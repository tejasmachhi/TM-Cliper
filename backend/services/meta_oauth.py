import os
import time
from typing import Dict, Any, Tuple, List, Optional
import requests

try:
    from backend.services.youtube_oauth import create_oauth_state
    from backend.services.token_encryption import decrypt_token
    from backend.database.models import ConnectedAccount
except ImportError:
    from services.youtube_oauth import create_oauth_state
    from services.token_encryption import decrypt_token
    from database.models import ConnectedAccount

META_APP_ID = os.getenv("META_APP_ID", "")
META_APP_SECRET = os.getenv("META_APP_SECRET", "")
META_REDIRECT_URI = os.getenv("META_REDIRECT_URI", "http://127.0.0.1:8000/api/social/callback?provider=meta")
PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", "").rstrip("/")

GRAPH_API_VERSION = "v20.0"
GRAPH_BASE = f"https://graph.facebook.com/{GRAPH_API_VERSION}"

INSTAGRAM_SCOPES = [
    "instagram_basic",
    "instagram_content_publish",
    "pages_show_list",
    "pages_read_engagement",
]

FACEBOOK_SCOPES = [
    "pages_show_list",
    "pages_read_engagement",
    "pages_manage_posts",
]


def is_meta_configured() -> bool:
    return bool(
        META_APP_ID
        and META_APP_SECRET
        and not META_APP_ID.startswith("your_")
        and not META_APP_SECRET.startswith("your_")
    )


def get_meta_requirements_info(platform: str) -> Dict[str, Any]:
    if platform == "instagram":
        return {
            "configured": is_meta_configured(),
            "required_env": ["META_APP_ID", "META_APP_SECRET", "META_REDIRECT_URI", "PUBLIC_BASE_URL"],
            "eligibility": "Requires an Instagram Professional (Business or Creator) account linked to a Facebook Page, plus Meta App Review approval for instagram_content_publish and instagram_basic.",
        }
    return {
        "configured": is_meta_configured(),
        "required_env": ["META_APP_ID", "META_APP_SECRET", "META_REDIRECT_URI"],
        "eligibility": "Requires a Facebook Page where you have publishing permissions, plus Meta App Review approval for pages_manage_posts and pages_show_list.",
    }


def generate_meta_authorization_url(session_id: str, target_platform: str = "facebook") -> Tuple[str, str]:
    scopes = INSTAGRAM_SCOPES if target_platform == "instagram" else FACEBOOK_SCOPES
    state = create_oauth_state(session_id, provider=target_platform, extra={"meta_target": target_platform})
    params = {
        "client_id": META_APP_ID,
        "redirect_uri": META_REDIRECT_URI,
        "state": state,
        "scope": ",".join(scopes),
        "response_type": "code",
    }
    query = "&".join(f"{k}={requests.utils.quote(str(v))}" for k, v in params.items())
    return f"https://www.facebook.com/{GRAPH_API_VERSION}/dialog/oauth?{query}", state


def exchange_meta_code_for_token(code: str) -> Dict[str, Any]:
    res = requests.get(
        f"{GRAPH_BASE}/oauth/access_token",
        params={
            "client_id": META_APP_ID,
            "redirect_uri": META_REDIRECT_URI,
            "client_secret": META_APP_SECRET,
            "code": code,
        },
        timeout=15,
    )
    if not res.ok:
        raise Exception(f"Meta token exchange failed ({res.status_code}).")
    short_data = res.json()
    short_token = short_data.get("access_token")

    # Exchange for long-lived user token
    ll_res = requests.get(
        f"{GRAPH_BASE}/oauth/access_token",
        params={
            "grant_type": "fb_exchange_token",
            "client_id": META_APP_ID,
            "client_secret": META_APP_SECRET,
            "fb_exchange_token": short_token,
        },
        timeout=15,
    )
    if ll_res.ok:
        return ll_res.json()
    return short_data


def fetch_meta_pages_and_ig(user_access_token: str) -> Dict[str, Any]:
    res = requests.get(
        f"{GRAPH_BASE}/me/accounts",
        params={
            "fields": "id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}",
            "access_token": user_access_token,
        },
        timeout=15,
    )
    if not res.ok:
        raise Exception("Failed to retrieve authorized Facebook Pages from Meta Graph API.")
    pages = res.json().get("data", [])
    fb_pages: List[Dict[str, Any]] = []
    ig_accounts: List[Dict[str, Any]] = []
    for p in pages:
        fb_pages.append({
            "page_id": p.get("id"),
            "page_name": p.get("name"),
            "page_access_token": p.get("access_token"),
            "picture": p.get("picture", {}).get("data", {}).get("url", ""),
        })
        ig = p.get("instagram_business_account")
        if ig and ig.get("id"):
            ig_accounts.append({
                "ig_id": ig.get("id"),
                "username": ig.get("username") or ig.get("name") or "Instagram Business",
                "profile_picture": ig.get("profile_picture_url", ""),
                "linked_page_id": p.get("id"),
                "page_access_token": p.get("access_token"),
            })
    return {"facebook_pages": fb_pages, "instagram_accounts": ig_accounts}


def publish_to_facebook_page(
    account: ConnectedAccount,
    file_path: str,
    title: str,
    description: str,
    target_page_id: Optional[str] = None,
) -> Dict[str, Any]:
    import json
    meta = json.loads(account.account_metadata_json or "{}")
    pages = meta.get("pages", [])
    chosen = None
    if target_page_id:
        chosen = next((p for p in pages if p.get("page_id") == target_page_id), None)
    if not chosen and pages:
        chosen = pages[0]

    page_id = (chosen or {}).get("page_id") or account.channel_id
    page_token = (chosen or {}).get("page_token_encrypted")
    if page_token:
        page_token = decrypt_token(page_token)
    elif account.encrypted_access_token:
        page_token = decrypt_token(account.encrypted_access_token)

    if not page_id or not page_token:
        raise Exception("No authorized Facebook Page token available. Please reconnect Facebook.")

    with open(file_path, "rb") as vf:
        res = requests.post(
            f"https://graph-video.facebook.com/{GRAPH_API_VERSION}/{page_id}/videos",
            data={
                "access_token": page_token,
                "title": (title or "")[:255],
                "description": (description or "")[:5000],
            },
            files={"source": (os.path.basename(file_path), vf, "video/mp4")},
            timeout=120,
        )
    if not res.ok:
        raise Exception(f"Facebook Page upload failed: {res.text[:250]}")
    data = res.json()
    vid = data.get("id")
    if not vid:
        raise Exception("Facebook did not return a video ID.")
    return {
        "platform_post_id": vid,
        "platform_url": f"https://www.facebook.com/{page_id}/videos/{vid}",
    }


def publish_to_instagram_reels(
    account: ConnectedAccount,
    public_video_url: str,
    caption: str,
) -> Dict[str, Any]:
    if not PUBLIC_BASE_URL or not public_video_url.startswith("https://"):
        raise Exception(
            "Instagram Graph API Reels publishing requires a publicly reachable HTTPS video_url "
            "(configure PUBLIC_BASE_URL to an HTTPS domain)."
        )
    if not account.encrypted_access_token:
        raise Exception("Instagram account connection has expired. Please reconnect.")

    token = decrypt_token(account.encrypted_access_token)
    ig_id = account.channel_id
    if not ig_id:
        raise Exception("Missing Instagram Business Account ID.")

    # Step 1: Create REELS media container
    create_res = requests.post(
        f"{GRAPH_BASE}/{ig_id}/media",
        data={
            "media_type": "REELS",
            "video_url": public_video_url,
            "caption": (caption or "")[:2200],
            "access_token": token,
        },
        timeout=30,
    )
    if not create_res.ok:
        raise Exception(f"Instagram container creation failed: {create_res.text[:250]}")
    creation_id = create_res.json().get("id")
    if not creation_id:
        raise Exception("Instagram did not return a media container ID.")

    # Step 2: Poll container status until FINISHED
    for _ in range(20):
        st_res = requests.get(
            f"{GRAPH_BASE}/{creation_id}",
            params={"fields": "status_code", "access_token": token},
            timeout=15,
        )
        if st_res.ok:
            code = st_res.json().get("status_code")
            if code == "FINISHED":
                break
            if code == "ERROR":
                raise Exception("Instagram failed to process the uploaded Reel video.")
        time.sleep(3)

    # Step 3: Publish container
    pub_res = requests.post(
        f"{GRAPH_BASE}/{ig_id}/media_publish",
        data={"creation_id": creation_id, "access_token": token},
        timeout=30,
    )
    if not pub_res.ok:
        raise Exception(f"Instagram Reel publish failed: {pub_res.text[:250]}")
    media_id = pub_res.json().get("id")
    return {
        "platform_post_id": media_id,
        "platform_url": "https://www.instagram.com/reels/",
    }

import AppShell from '@/components/AppShell';
import '@/styles/globals.scss';
import '@/styles/layout.scss';

export const metadata = {
  title: {
    default: 'TM Clipper — Free Video Clipping, Editing & Publishing Studio',
    template: '%s | TM Clipper',
  },
  description:
    'Paste a YouTube video link or upload a video, generate short clips or full-length vertical conversions, customize watermarks and subtitles, and publish to YouTube, Instagram, and Facebook.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

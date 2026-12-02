import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Menu Bulk Upload - MenuMitra Staff Portal',
  description:
    'Staff portal to select an onboarded MenuMitra outlet, copy AI menu-extraction prompts, validate 42-column menu CSV files, and bulk import menus.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function MenuUploadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

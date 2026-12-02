import React from 'react';
import FooterSection from '@/components/organisms/FooterSection';
import MenuUploadWorkspace from '@/components/menu-upload/MenuUploadWorkspace';

interface MenuUploadPageProps {
  searchParams?: Promise<{ outletId?: string }>;
}

export default async function MenuUploadPage({ searchParams }: MenuUploadPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const rawId = params?.outletId ? Number(params.outletId) : NaN;
  const initialOutletId = Number.isFinite(rawId) && rawId > 0 ? rawId : null;

  return (
    <>
      <section className="pt-[200px] pb-[100px] max-md:pt-150 relative overflow-hidden">
        <div className="absolute left-1/2 top-0 w-full h-[550px] -translate-x-1/2 bg-cover bg-[url('/images/hero-gradient.png')] bg-no-repeat bg-center opacity-70 md:hidden -z-10" />
        <div className="container relative">
          <div className="mb-12 text-center max-w-[680px] mx-auto">
            <h2>Menu Bulk Upload</h2>
            <p className="text-lg text-gray-600 mt-4 leading-relaxed">
              Sign in as MenuMitra staff, pick an onboarded outlet, generate a 42-column CSV from
              menu photos using our AI prompt, and bulk-import items directly into the outlet.
            </p>
          </div>
          <MenuUploadWorkspace initialOutletId={initialOutletId} />
        </div>
      </section>
      <FooterSection />
    </>
  );
}

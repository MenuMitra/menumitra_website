'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import FooterSection from '@/components/organisms/FooterSection';
import { Download, Smartphone, Monitor, Calendar, ExternalLink, Globe, Tag, HardDrive, FileText } from 'lucide-react';
import SectionDivider from '@/components/atoms/SectionDivider';
import { website } from '@/config/contact';
import { useAOS } from '@/hooks/useAOS';
import {
  API_ENDPOINTS,
  PRODUCT_DOWNLOAD_URLS,
  resolveProductDownloadUrl,
} from '@/config/api';

interface DownloadItem {
  version: string | null;
  filename: string | null;
  download_url: string | null;
  file_size_mb: number;
  version_folder: string | null;
  release_date?: string | null;
}

interface DownloadsResponse {
  mobile_app: DownloadItem;
  pos_app: DownloadItem;
}

const ProductsPage: React.FC = () => {
  const { refreshAOS } = useAOS();
  const [downloadsData, setDownloadsData] = useState<DownloadsResponse | null>(null);
  
  useEffect(() => {
    // Refresh AOS when component mounts to ensure animations work on first load
    const timer = setTimeout(() => {
      refreshAOS();
    }, 100);
    
    return () => clearTimeout(timer);
  }, [refreshAOS]);
  
  useEffect(() => {
    const fetchDownloads = async () => {
      try {
        const response = await fetch(API_ENDPOINTS.GET_LATEST_DOWNLOADS);
        if (response.ok) {
          const data = await response.json();
          setDownloadsData(data.downloads);
        }
      } catch (error) {
        console.error("Failed to fetch latest downloads:", error);
      }
    };
    
    fetchDownloads();
  }, []);

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const mobileVersion = downloadsData?.mobile_app?.version || '2.4.0';
  const mobileSizeMb = downloadsData?.mobile_app?.file_size_mb || 130.37;
  const posVersion = downloadsData?.pos_app?.version || '2.4.0';
  const posSizeMb = downloadsData?.pos_app?.file_size_mb || 133.29;

  const productsV2 = [
    {
      name: 'Mobile App',
      image: 'images/mm/mm.png',
      description: 'Revolutionary restaurant management platform with AI-powered insights, real-time analytics, and advanced automation features for modern restaurant owners.',
      downloadUrl: resolveProductDownloadUrl(
        downloadsData?.mobile_app,
        PRODUCT_DOWNLOAD_URLS.mobileApp
      ),
      platform: 'Android 6.0 and above',
      details: [
        { icon: <Tag className="w-4 h-4" />, text: `Version: ${mobileVersion}` },
        ...(downloadsData?.mobile_app?.release_date
          ? [{ icon: <Calendar className="w-4 h-4" />, text: `Released: ${formatDate(downloadsData.mobile_app.release_date)}` }]
          : []),
        { icon: <HardDrive className="w-4 h-4" />, text: `Size: ${mobileSizeMb} MB` }
      ]
    },
    {
      name: 'POS System',
      image: 'images/mm/mm.png',
      description: 'Next-generation point-of-sale system featuring cloud synchronization, advanced inventory management, and integrated payment processing.',
      downloadUrl: resolveProductDownloadUrl(
        downloadsData?.pos_app,
        PRODUCT_DOWNLOAD_URLS.posApp
      ),
      platform: 'Windows 7 and above',
      details: [
        { icon: <Tag className="w-4 h-4" />, text: `Version: ${posVersion}` },
        ...(downloadsData?.pos_app?.release_date
          ? [{ icon: <Calendar className="w-4 h-4" />, text: `Released: ${formatDate(downloadsData.pos_app.release_date)}` }]
          : []),
        { icon: <HardDrive className="w-4 h-4" />, text: `Size: ${posSizeMb} MB` }
      ]
    }
  ];

  const productsV2Web = {
    production: [
      {
        name: 'MenuMitra Kitchen Display System',
        url: website.kds,
        description: 'Advanced Kitchen Display System with order prioritization, cooking timers, and seamless kitchen workflow management.'
      },
      {
        name: 'MenuMitra Customer Display System',
        url: website.cds,
        description: 'Interactive Customer Display System for order tracking, promotions, and enhanced customer engagement experience.'
      }
    ],
    testing: [
      {
        name: 'Menumitra Stats (Test)',
        url: 'https://test-menumitra-stats-v2.netlify.app',
        description: 'Analytics dashboard testing environment - Experiment with new reporting features and data visualization tools.'
      },
      {
        name: 'Menumitra KDS (Test)',
        url: 'https://test-menumitra-kds-v2.netlify.app',
        description: 'Kitchen Display System testing environment - Validate new kitchen workflows and order management features.'
      },
      {
        name: 'Menumitra CDS (Test)',
        url: 'https://test-menumitra-cds-v2.netlify.app',
        description: 'Customer Display System testing environment - Test new customer engagement features and interface designs.'
      },
      {
        name: 'Menumitra Customer (Test)',
        url: 'https://test-menumitra-customer-v2.netlify.app',
        description: 'Customer application testing environment - Validate new ordering features and user experience improvements.'
      }
    ]
  };

  return (
    <>
      {/* Main Content */}
      <section className="pb-20 relative pt-[230px] ">
        <div className="container">
          <div className="text-center mx-auto mb-25">
            <h2 className="mb-8">Complete Restaurant Management Suite</h2>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Transform your restaurant operations with our comprehensive suite of applications. 
              From order management to analytics, we provide everything you need to run a successful restaurant business.
            </p>
          </div>
          
   


          <SectionDivider className="my-16" />

          <div className="text-center mx-auto mb-16">
            <h2 className="mb-4">Applications</h2>
            <p className="text-gray-600 max-w-2xl mx-auto mb-4">
              Powerful restaurant management applications built with cutting-edge technology. 
              Download our production-ready solutions designed for modern restaurant operations.
            </p>
            <Link 
              href="/changelog" 
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary-600 bg-primary-50 rounded-full hover:bg-primary-100 transition-colors border border-primary-200/60"
            >
              <FileText className="w-4 h-4" />
              View Release History &amp; Changelog
            </Link>
          </div>
          <div
            className=" grid grid-cols-2 max-sm:grid-cols-1 gap-8 relative z-10"
            data-aos="fade-up"
            data-aos-offset={200}
            data-aos-duration={300}
            data-aos-delay={200}
            data-aos-once="true"
          >
            {productsV2.map((product, index) => (
              <div key={index} className="bg-white shadow-box rounded-medium p-2.5">
                <div className="border border-dashed rounded border-gray-100 p-10 h-full max-lg:p-5 text-center">
                  <div className="flex items-center justify-center gap-4 mb-8">
                    <img
                      src={product.image}
                      alt={`${product.name} image`}
                      className="w-12 h-12 object-contain"
                    />
                    <h3 className="mb-0">{product.name}</h3>
                  </div>
                  <p className="mb-4 text-gray-600">{product.description}</p>
                  
                  <hr className="w-full border-gray-200 mb-4" />

                  <div className="flex justify-center mb-8">
                    <div className="flex flex-col text-sm text-gray-600 items-start">
                      <p className="flex items-center gap-2 m-0">
                        {product.platform.includes('Android') ? (
                          <Smartphone className="w-4 h-4" />
                        ) : (
                          <Monitor className="w-4 h-4" />
                        )}
                        {product.platform}
                      </p>
                      {product.details.map((detail, idx) => (
                        <p key={idx} className="flex items-center gap-2 m-0">
                          {detail.icon}
                          {detail.text}
                        </p>
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-center mt-4">
                    <a 
                      href={product.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-navbar btn-sm flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" color="white" />
                      Download
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <SectionDivider className="my-16" />

      {/* V2 Web Products Section */}
      <section className="pb-20 relative">
        <div className="container">
          <div className="text-center mx-auto mb-25">
            <h2 className="mb-8">Web Applications - Cloud-Powered Solutions</h2>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Access our cutting-edge web-based applications designed for modern restaurant operations. 
              Built with the latest technology stack, these applications provide seamless, real-time collaboration 
              and management capabilities across all your restaurant operations.
            </p>
          </div>

          <div 
            className="grid grid-cols-1 lg:grid-cols-1 gap-12"
            data-aos="fade-up"
            data-aos-offset={200}
            data-aos-duration={300}
            data-aos-delay={300}
            data-aos-once="true"
          >
            {/* Production Environment */}
            <div className="bg-white shadow-box rounded-medium p-8">
              <div className="text-center mb-8">
                <h3 className="text-2xl font-semibold mb-4 flex items-center justify-center gap-3">
                  <Globe className="w-6 h-6 text-green-600" />
                  Live Web Applications
                </h3>
                <p className="text-gray-600">
                  Live web apps — click to open.
                </p>

                <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
                  <span className="text-xs font-medium px-3 py-1 rounded-full bg-green-50 text-green-700 border border-green-100">
                    Secure
                  </span>
                  <span className="text-xs font-medium px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                    Fast
                  </span>
                  <span className="text-xs font-medium px-3 py-1 rounded-full bg-gray-50 text-gray-700 border border-gray-100">
                    Always On
                  </span>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-6">
                {productsV2Web.production.map((product, index) => (
                  <div 
                    key={index} 
                    className="bg-white shadow-box rounded-medium p-2.5"
                    data-aos="fade-up"
                    data-aos-offset={100}
                    data-aos-duration={300}
                    data-aos-delay={400 + (index * 50)}
                    data-aos-once="true"
                  >
                    <div className="border border-dashed rounded border-gray-100 p-6 h-full max-lg:p-5 text-center flex flex-col">
                      <div className="flex-1">
                        <h4 className="font-semibold text-lg mb-2">{product.name}</h4>
                        <p className="text-sm text-gray-600 mb-3">{product.description}</p>
                        <a 
                          href={product.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline text-sm font-medium break-all"
                        >
                          {product.url}
                        </a>
                      </div>

                      <div className="pt-5 flex justify-center">
                        <a 
                          href={product.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-navbar btn-sm flex items-center justify-center gap-2 w-full"
                        >
                          <ExternalLink className="w-4 h-4" color="white" />
                          Visit
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

     
      
      <FooterSection />
    </>
  );
};

export default ProductsPage;

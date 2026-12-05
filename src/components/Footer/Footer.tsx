import React from 'react';
import { Github, Lock, MapPin, ShieldCheck, Sparkles, User } from 'lucide-react';
import type { Language } from '../../types';

interface FooterProps {
  language: Language;
}

export const Footer: React.FC<FooterProps> = ({ language }) => {
  const isBn = language === 'bn';

  return (
    <footer className="mt-16 border-t border-slate-800 bg-[#07192d] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand & Developer Info */}
          <div className="space-y-4">
            <div className="inline-flex items-center rounded-xl bg-white px-3 py-1.5 shadow-sm">
              <img
                src="/logo.png"
                alt="PrintSmart — Smart Printing. Less Cost. Zero Hassle."
                className="h-10 w-auto object-contain"
              />
            </div>

            <p className="text-xs leading-relaxed text-slate-400">
              {isBn
                ? 'শিক্ষার্থী, গবেষক ও শিক্ষকদের একাডেমিক প্রিন্টিং খরচ কমাতে তৈরি হালকা ও গোপনীয়তা-সুরক্ষিত PDF অপ্টিমাইজেশন প্ল্যাটফর্ম।'
                : 'Lightweight, privacy-first academic PDF print optimization platform built to reduce printing costs for students, researchers, and teachers.'}
            </p>

            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  {isBn ? 'নির্মাতা: সাগর কুমার পাল' : 'Developer: Sagor Kumar Pal'}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Dhaka, Bangladesh</span>
              </li>
              <li>
                <a
                  href="https://github.com/SagorKumarPal45"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-slate-300 transition hover:text-emerald-400"
                >
                  <Github className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>github.com/SagorKumarPal45</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Column 2: Features */}
          <div>
            <h4 className="mb-4 text-xs font-bold tracking-wider text-white uppercase">
              {isBn ? 'মূল বৈশিষ্ট্য' : 'Features'}
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li>{isBn ? 'স্বয়ংক্রিয় রঙ ও সাদা-কালো শনাক্তকরণ' : 'Smart Color vs B&W Detection'}</li>
              <li>{isBn ? 'পর্যালোচনা (Needs Review) যাচাই কিউ' : 'Priority Needs-Review Queue'}</li>
              <li>{isBn ? 'সূক্ষ্ম গ্রাফ লাইন ও লোগো বিশ্লেষণ' : 'Thin Graph & Margin Logo Analysis'}</li>
              <li>{isBn ? 'অরিজিনাল কোয়ালিটিতে PDF বিভাজন' : 'Lossless Vector PDF Splitting'}</li>
              <li>{isBn ? 'টাকা (৳) প্রিন্টিং খরচ ক্যালকুলেটর' : 'BDT (৳) Print Cost Calculator'}</li>
              <li>{isBn ? 'ইংরেজি ও বাংলা ভাষা সাপোর্ট' : 'English & Bangla (বাংলা) UI'}</li>
            </ul>
          </div>

          {/* Column 3: Architecture & Tech */}
          <div>
            <h4 className="mb-4 text-xs font-bold tracking-wider text-white uppercase">
              {isBn ? 'প্রযুক্তি ও নিরাপত্তা' : 'Architecture'}
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li>{isBn ? '১০০% লোকাল ব্রাউজার প্রসেসিং' : '100% Browser-Side Execution'}</li>
              <li>{isBn ? 'ওয়েব ওয়ার্কার মেমোরি অপ্টিমাইজেশন' : 'Web Worker Sequential Pipeline'}</li>
              <li>{isBn ? 'কম র‍্যাম (৪ জিবি) ডিভাইস বান্ধব' : 'Low-End Device (4GB RAM) Friendly'}</li>
              <li>{isBn ? 'কোনো পেইড AI API নির্ভরতা নেই' : 'Zero Paid AI API Dependencies'}</li>
              <li>{isBn ? 'অফলাইন PWA সাপোর্ট' : 'Offline-Capable PWA Support'}</li>
            </ul>
          </div>

          {/* Column 4: Zero-Storage Promise */}
          <div>
            <h4 className="mb-4 text-xs font-bold tracking-wider text-white uppercase">
              {isBn ? 'গোপনীয়তার নিশ্চয়তা' : 'Privacy Guarantee'}
            </h4>
            <p className="text-xs leading-relaxed text-slate-400">
              {isBn
                ? 'আমি আপনার কোনো PDF ফাইল, লেখা, ছবি বা ব্যক্তিগত তথ্য সংগ্রহ বা সংরক্ষণ করি না। সম্পূর্ণ সফটওয়্যারটি সরাসরি আপনার ব্রাউজারেই চলে—কোনো কিছুই আমার ডাটাবেস বা সার্ভারে সংরক্ষিত হয় না।'
                : 'I do not store, upload, or collect any of your PDF files, document contents, or personal data. This software runs completely inside your browser — nothing is saved to my database or anywhere else.'}
            </p>

            <a
              href="https://github.com/SagorKumarPal45"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-emerald-500/60 hover:text-emerald-400"
            >
              <Github className="h-3.5 w-3.5" />
              <span>{isBn ? 'GitHub প্রোফাইল দেখুন' : 'Visit GitHub'}</span>
            </a>
          </div>
        </div>

        {/* Bottom Copyright & Trust Badges */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-800/90 pt-6 sm:flex-row">
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} PrintSmart — Sagor Kumar Pal.{' '}
            {isBn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1 text-[11px] font-medium text-slate-300">
              <Lock className="h-3 w-3 text-emerald-400" />
              100% Local Browser
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1 text-[11px] font-medium text-slate-300">
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
              Zero PDF Storage
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1 text-[11px] font-medium text-slate-300">
              <Sparkles className="h-3 w-3 text-emerald-400" />
              Open Source
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};

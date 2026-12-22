import { Info } from 'lucide-react';

interface InfoTipProps {
  text: string;
}

export default function InfoTip({ text }: InfoTipProps) {
  return (
    <span className="relative inline-flex items-center group cursor-help ml-1 align-middle">
      <Info className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 rounded-xl bg-slate-900 text-white text-[11px] font-normal normal-case tracking-normal leading-relaxed px-3 py-2 shadow-xl z-40 text-left">
        {text}
      </span>
    </span>
  );
}

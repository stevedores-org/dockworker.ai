import React from 'react';
import { motion } from 'framer-motion';

interface LegalViewProps {
  content: string;
  onBack: () => void;
}

export const LegalView: React.FC<LegalViewProps> = ({ content, onBack }) => {
  // Simple markdown-to-JSX converter for basic headers and lists
  const renderContent = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('# ')) {
        return (
          <h1
            key={i}
            className="text-4xl font-black text-white mt-12 mb-6 tracking-tight uppercase"
          >
            {line.replace('# ', '')}
          </h1>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h2 key={i} className="text-2xl font-bold text-white mt-10 mb-4 tracking-tight">
            {line.replace('## ', '')}
          </h2>
        );
      }
      if (line.startsWith('### ')) {
        return (
          <h3 key={i} className="text-xl font-bold text-blue-400 mt-8 mb-3">
            {line.replace('### ', '')}
          </h3>
        );
      }
      if (line.startsWith('- ')) {
        return (
          <li key={i} className="ml-6 mb-2 text-gray-400 list-disc">
            {line.replace('- ', '')}
          </li>
        );
      }
      if (line.trim() === '') return <div key={i} className="h-4" />;

      return (
        <p key={i} className="text-gray-400 leading-relaxed mb-4 text-lg">
          {line}
        </p>
      );
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto px-6 py-20"
    >
      <button
        onClick={onBack}
        className="mb-12 text-gray-500 hover:text-white flex items-center gap-2 group transition-all"
      >
        <span className="group-hover:-translate-x-1 transition-transform">←</span>
        Back to Dashboard
      </button>

      <div className="bg-[#111] border border-gray-800 rounded-3xl p-8 md:p-12 shadow-2xl">
        <div className="prose prose-invert max-w-none">{renderContent(content)}</div>
      </div>

      <div className="mt-16 flex justify-center">
        <button
          onClick={onBack}
          className="px-10 py-4 rounded-xl bg-gray-800 text-white font-bold hover:bg-gray-700 transition-all border border-gray-700"
        >
          I Understand
        </button>
      </div>
    </motion.div>
  );
};

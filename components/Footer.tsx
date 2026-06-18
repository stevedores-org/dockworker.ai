import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="fixed bottom-4 right-4 z-40">
      <button className="bg-gray-700 text-gray-300 rounded-full w-10 h-10 flex items-center justify-center shadow-lg hover:bg-gray-600 transition-colors text-xl font-bold">
        ?
      </button>
    </footer>
  );
};

export default Footer;

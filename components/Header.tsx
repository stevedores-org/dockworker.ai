import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="bg-gray-800 p-4 text-gray-100 shadow-md">
      <div className="container mx-auto flex justify-between items-center">
        <div className="text-xl font-bold text-green-400">dockworker.ai</div>
        <nav>
          <ul className="flex space-x-4">
            <li>
              <a href="#" className="text-gray-300 hover:text-green-400">
                Docs
              </a>
            </li>
            <li>
              <a href="#" className="text-gray-300 hover:text-green-400">
                Upgrade
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
};

export default Header;

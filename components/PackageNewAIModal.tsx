import React, { useState } from 'react';
import Modal from './Modal';
import { PackageNewAIForm } from '../types';
import { AGENT_TYPES, CONTAINER_REGISTRIES, DEFAULT_RUST_TEMPLATE } from '../constants';

interface PackageNewAIModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPackage: (formData: PackageNewAIForm) => void;
}

const PackageNewAIModal: React.FC<PackageNewAIModalProps> = ({ isOpen, onClose, onPackage }) => {
  const [activeTab, setActiveTab] = useState<'config' | 'rust'>('config');
  const [formData, setFormData] = useState<PackageNewAIForm>({
    agentName: '',
    agentType: AGENT_TYPES[0] || '',
    containerRegistry: CONTAINER_REGISTRIES[0] || '',
    sourceDirectory: '/path/to/agent/source',
    deploymentTargetKnative: true,
    deploymentTargetCloudRun: false,
    deploymentTargetCustomK8s: false,
    rustSource: DEFAULT_RUST_TEMPLATE,
    useWasmRuntime: true
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPackage(formData);
    onClose();
  };

  const isRust = formData.agentType.includes('RUST');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Package New AI Agent">
      <div className="flex border-b border-gray-700 mb-4">
        <button
          onClick={() => setActiveTab('config')}
          className={`px-4 py-2 text-sm font-medium ${activeTab === 'config' ? 'text-green-400 border-b-2 border-green-400' : 'text-gray-400 hover:text-gray-200'}`}
        >
          General Config
        </button>
        {isRust && (
          <button
            onClick={() => setActiveTab('rust')}
            className={`px-4 py-2 text-sm font-medium ${activeTab === 'rust' ? 'text-orange-400 border-b-2 border-orange-400' : 'text-gray-400 hover:text-gray-200'}`}
          >
            Rust Logic (Source)
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {activeTab === 'config' ? (
          <>
            <div>
              <label htmlFor="agentName" className="block text-sm font-medium text-gray-300">
                Agent Name
              </label>
              <input
                type="text"
                id="agentName"
                name="agentName"
                value={formData.agentName}
                onChange={handleChange}
                placeholder="e.g., rust-log-processor"
                className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-green-500"
                required
              />
            </div>
            <div>
              <label htmlFor="agentType" className="block text-sm font-medium text-gray-300">
                Agent Type
              </label>
              <select
                id="agentType"
                name="agentType"
                value={formData.agentType}
                onChange={handleChange}
                className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-green-500"
              >
                {AGENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            {isRust && (
              <div className="p-3 bg-orange-900 bg-opacity-20 border border-orange-500 border-opacity-30 rounded-md">
                <p className="text-xs text-orange-300 font-medium italic">
                  Note: Rust agents are compiled to WebAssembly (WASM) by default for secure
                  multi-tenant execution.
                </p>
              </div>
            )}
            <div>
              <label
                htmlFor="containerRegistry"
                className="block text-sm font-medium text-gray-300"
              >
                Container Registry
              </label>
              <select
                id="containerRegistry"
                name="containerRegistry"
                value={formData.containerRegistry}
                onChange={handleChange}
                className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none"
              >
                {CONTAINER_REGISTRIES.map((registry) => (
                  <option key={registry} value={registry}>
                    {registry}
                  </option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-300">
              Sentinel Main (src/lib.rs)
            </label>
            <textarea
              name="rustSource"
              value={formData.rustSource}
              onChange={handleChange}
              rows={10}
              className="w-full bg-gray-900 text-orange-200 font-mono text-xs p-3 border border-gray-700 rounded-md focus:ring-orange-500 outline-none"
            />
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="useWasmRuntime"
                name="useWasmRuntime"
                checked={formData.useWasmRuntime}
                onChange={handleChange}
                className="h-4 w-4 bg-gray-700 border-gray-600 rounded text-orange-500 focus:ring-orange-500"
              />
              <label htmlFor="useWasmRuntime" className="text-sm text-gray-400 italic">
                Optimize for WASM Edge (Recommended)
              </label>
            </div>
          </div>
        )}

        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-700">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`px-4 py-2 rounded-md font-semibold transition-colors ${isRust ? 'bg-orange-600 hover:bg-orange-700' : 'bg-green-600 hover:bg-green-700'}`}
          >
            {isRust ? 'Compile & Package' : 'Package Agent'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default PackageNewAIModal;

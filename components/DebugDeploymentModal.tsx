import React, { useState } from 'react';
import Modal from './Modal';
import { DebugDeploymentForm, Agent } from '../types';
import { ENVIRONMENTS } from '../constants';

interface DebugDeploymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDebug: (formData: DebugDeploymentForm) => void;
  agents: Agent[];
}

const DebugDeploymentModal: React.FC<DebugDeploymentModalProps> = ({
  isOpen,
  onClose,
  onDebug,
  agents
}) => {
  const [formData, setFormData] = useState<DebugDeploymentForm>({
    selectedAgent: agents.length > 0 ? agents[0].id : '',
    environment: ENVIRONMENTS[0] || '',
    enableVerboseLogging: false,
    attachDebuggerPort: false,
    performanceProfiling: false
  });

  // Reset form when modal opens or agents change

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type, checked } = e.target as HTMLInputElement;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onDebug(formData);
    onClose();
  };

  const selectedAgentName = agents.find((agent) => agent.id === formData.selectedAgent)?.name || '';
  let deploymentCommand = `kubectl debug ${selectedAgentName}`;
  if (formData.enableVerboseLogging) {
    deploymentCommand += ' --verbose';
  }
  if (formData.attachDebuggerPort) {
    deploymentCommand += ' --attach';
  }
  // Performance profiling might add another flag, keeping it simple for now
  if (formData.performanceProfiling) {
    deploymentCommand += ' --profile';
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Debug Deployment">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="selectedAgent" className="block text-sm font-medium text-gray-300">
            Select Agent
          </label>
          <select
            id="selectedAgent"
            name="selectedAgent"
            value={formData.selectedAgent}
            onChange={handleChange}
            className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-green-500 focus:border-green-500"
            disabled={agents.length === 0}
          >
            {agents.length === 0 && <option value="">No agents available</option>}
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="environment" className="block text-sm font-medium text-gray-300">
            Environment
          </label>
          <select
            id="environment"
            name="environment"
            value={formData.environment}
            onChange={handleChange}
            className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-green-500 focus:border-green-500"
          >
            {ENVIRONMENTS.map((env) => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-gray-300">Debug Options</legend>
          <div className="mt-2 space-y-2">
            <div>
              <input
                type="checkbox"
                id="enableVerboseLogging"
                name="enableVerboseLogging"
                checked={formData.enableVerboseLogging}
                onChange={handleChange}
                className="focus:ring-green-500 h-4 w-4 text-green-600 border-gray-500 rounded bg-gray-700"
              />
              <label htmlFor="enableVerboseLogging" className="ml-2 text-sm text-gray-300">
                Enable verbose logging
              </label>
            </div>
            <div>
              <input
                type="checkbox"
                id="attachDebuggerPort"
                name="attachDebuggerPort"
                checked={formData.attachDebuggerPort}
                onChange={handleChange}
                className="focus:ring-green-500 h-4 w-4 text-green-600 border-gray-500 rounded bg-gray-700"
              />
              <label htmlFor="attachDebuggerPort" className="ml-2 text-sm text-gray-300">
                Attach debugger port
              </label>
            </div>
            <div>
              <input
                type="checkbox"
                id="performanceProfiling"
                name="performanceProfiling"
                checked={formData.performanceProfiling}
                onChange={handleChange}
                className="focus:ring-green-500 h-4 w-4 text-green-600 border-gray-500 rounded bg-gray-700"
              />
              <label htmlFor="performanceProfiling" className="ml-2 text-sm text-gray-300">
                Performance profiling
              </label>
            </div>
          </div>
        </fieldset>
        <div>
          <label className="block text-sm font-medium text-gray-300">Deployment Command</label>
          <div className="mt-1 p-3 bg-gray-900 border border-gray-700 rounded-md text-sm text-gray-400 font-mono overflow-auto whitespace-pre-wrap">
            {deploymentCommand}
          </div>
        </div>
        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-700">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Start Debug Session
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default DebugDeploymentModal;

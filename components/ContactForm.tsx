import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Mail, Send, User, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';

interface ContactFormProps {
  onBack: () => void;
  onNavigatePrivacy?: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ContactForm: React.FC<ContactFormProps> = ({ onBack, onNavigatePrivacy }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: '',
    website: '' // honeypot field — bots fill this, humans don't see it
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Honeypot check — if filled, silently reject (bot)
    if (formData.website) {
      toast.success('Message sent successfully!');
      setFormData({ name: '', email: '', message: '', website: '' });
      return;
    }

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      toast.error('Please fill in all fields');
      return;
    }

    if (!EMAIL_REGEX.test(formData.email)) {
      toast.error('Please enter a valid email address');
      return;
    }

    setIsSubmitting(true);

    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          message: formData.message.trim()
        })
      });

      if (!resp.ok) {
        throw new Error(`Server responded with ${resp.status}`);
      }

      toast.success('Message sent successfully! Our team will reach out soon.');
      setFormData({ name: '', email: '', message: '', website: '' });
      setTimeout(onBack, 2000);
    } catch (error) {
      console.error('Failed to send message:', error);
      toast.error('Failed to send message. Please try again or email us at community@stevedores.org.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-2xl mx-auto px-6 py-20"
    >
      <button
        onClick={onBack}
        className="mb-12 text-gray-500 hover:text-white flex items-center gap-2 group transition-all"
      >
        <span className="group-hover:-translate-x-1 transition-transform">&larr;</span>
        Back to Dashboard
      </button>

      <div className="bg-[#111] border border-gray-800 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-8 md:p-12">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-blue-600/20 rounded-xl flex items-center justify-center text-blue-400 border border-blue-500/20">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white tracking-tight uppercase">
                Get in Touch
              </h1>
              <p className="text-gray-500 font-medium">Enterprise AI solutions & support</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Honeypot field — hidden from humans, bots will fill it */}
            <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
              <label htmlFor="website">Website</label>
              <input
                id="website"
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="contact-name"
                className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 flex items-center gap-2"
              >
                <User className="w-3 h-3" /> Full Name
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="John Doe"
                className="w-full bg-gray-900/50 border border-gray-800 rounded-xl px-4 py-4 text-white placeholder-gray-700 focus:outline-none focus:border-blue-500/50 transition-all"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="contact-email"
                className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 flex items-center gap-2"
              >
                <Mail className="w-3 h-3" /> Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="john@enterprise.ai"
                className="w-full bg-gray-900/50 border border-gray-800 rounded-xl px-4 py-4 text-white placeholder-gray-700 focus:outline-none focus:border-blue-500/50 transition-all"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="contact-message"
                className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 flex items-center gap-2"
              >
                <MessageSquare className="w-3 h-3" /> Message
              </label>
              <textarea
                id="contact-message"
                required
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                placeholder="Tell us about your AI requirements..."
                rows={5}
                className="w-full bg-gray-900/50 border border-gray-800 rounded-xl px-4 py-4 text-white placeholder-gray-700 focus:outline-none focus:border-blue-500/50 transition-all resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-5 bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest rounded-2xl shadow-lg shadow-blue-600/20 transition-all transform hover:-translate-y-1 disabled:opacity-50 disabled:hover:translate-y-0 flex items-center justify-center gap-3"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Send Message
                </>
              )}
            </button>
          </form>
        </div>

        <div className="bg-gray-900/50 border-t border-gray-800 p-6 text-center">
          <p className="text-xs text-gray-500">
            By sending this message, you agree to our{' '}
            {onNavigatePrivacy ? (
              <button onClick={onNavigatePrivacy} className="text-blue-400 hover:underline">
                Privacy Policy
              </button>
            ) : (
              <span className="text-blue-400">Privacy Policy</span>
            )}
            .
          </p>
        </div>
      </div>
    </motion.div>
  );
};

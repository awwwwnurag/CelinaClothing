import React, { useState } from 'react';
import { PanelsTopLeft, Trash2, Clock } from 'lucide-react';
import axios from 'axios';
import { useToast } from '../context/ToastContext';

const defaultFlashSale = {
  isActive: false,
  title: 'Daily Deals End Tonight',
  subtitle: 'Limited time offers on best sellers, festive edits, and cotton essentials.',
  offerTitle: 'Limited Time Offers',
  offerSubtitle: 'Extra 15% off selected collections.',
  link: '/shop?sale=true',
  endsAt: ''
};

export const AdminHomepageBuilder = ({ globalSettings, setGlobalSettings, getAuthConfig }) => {
  const toast = useToast();
  const [draggedSection, setDraggedSection] = useState(null);
  const flashSale = { ...defaultFlashSale, ...(globalSettings?.flashSale || {}) };

  const updateFlashSaleField = (field, value) => {
    setGlobalSettings({
      ...globalSettings,
      flashSale: {
        ...flashSale,
        [field]: value
      }
    });
  };

  const handleSaveLayout = async () => {
    try {
      const config = getAuthConfig();
      await axios.put('/api/settings', {
        homepageLayout: globalSettings?.homepageLayout,
        flashSale
      }, config);
      toast.success('Homepage layout and flash sale settings saved successfully!');
    } catch (err) {
      toast.error('Failed to save layout: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleSaveFlashSale = async () => {
    try {
      const config = getAuthConfig();
      await axios.put('/api/settings', { flashSale }, config);
      toast.success(`Flash Sale banner ${flashSale.isActive ? 'enabled' : 'disabled'} and saved!`);
    } catch (err) {
      toast.error('Failed to save flash sale settings: ' + (err.response?.data?.message || err.message));
    }
  };

  const toDatetimeLocal = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  return (
    <div className="space-y-6">
      {/* Flash Sale Offer Toggle & Settings */}
      <div className="bg-white dark:bg-zinc-900 border border-brand-border p-6 rounded-lg shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-border pb-3">
          <h3 className="font-Poppins font-black text-sm uppercase tracking-wider text-black dark:text-white flex items-center gap-2">
            <Clock size={18} /> Flash Sale Offer Banner
          </h3>
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <span className={`text-xs font-bold uppercase tracking-wider ${flashSale.isActive ? 'text-green-600' : 'text-gray-400'}`}>
              {flashSale.isActive ? 'Active (Visible on Home)' : 'Hidden'}
            </span>
            <input
              type="checkbox"
              checked={Boolean(flashSale.isActive)}
              onChange={(e) => updateFlashSaleField('isActive', e.target.checked)}
              className="sr-only peer"
            />
            <div className="relative w-11 h-6 bg-gray-200 rounded-full peer peer-checked:bg-green-600 transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </div>

        <p className="text-xs text-gray-500">
          When enabled, the Flash Sale countdown and offer card automatically appear on the homepage (and automatically hide if the end time passes).
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">Banner Headline</label>
            <input
              type="text"
              value={flashSale.title}
              onChange={(e) => updateFlashSaleField('title', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-xs text-black"
              placeholder="Daily Deals End Tonight"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">Ends At (optional)</label>
            <input
              type="datetime-local"
              value={toDatetimeLocal(flashSale.endsAt)}
              onChange={(e) => updateFlashSaleField('endsAt', e.target.value ? new Date(e.target.value).toISOString() : '')}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-xs text-black"
            />
            <span className="text-[10px] text-gray-400">Leave blank to count down to midnight tonight.</span>
          </div>
          <div className="md:col-span-2">
            <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">Banner Subtitle</label>
            <input
              type="text"
              value={flashSale.subtitle}
              onChange={(e) => updateFlashSaleField('subtitle', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-xs text-black"
              placeholder="Limited time offers on best sellers, festive edits, and cotton essentials."
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">Side Offer Title</label>
            <input
              type="text"
              value={flashSale.offerTitle}
              onChange={(e) => updateFlashSaleField('offerTitle', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-xs text-black"
              placeholder="Limited Time Offers"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">Side Offer Subtitle</label>
            <input
              type="text"
              value={flashSale.offerSubtitle}
              onChange={(e) => updateFlashSaleField('offerSubtitle', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-xs text-black"
              placeholder="Extra 15% off selected collections."
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">Offer Card Link</label>
            <input
              type="text"
              value={flashSale.link}
              onChange={(e) => updateFlashSaleField('link', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-xs text-black"
              placeholder="/shop?sale=true"
            />
          </div>
        </div>

        <button onClick={handleSaveFlashSale} className="bg-black text-white px-6 py-2.5 rounded-full text-xs font-bold uppercase hover:bg-neutral-800 transition">
          Save Flash Sale Offer
        </button>
      </div>

      {/* Homepage Layout Builder */}
      <div className="bg-white dark:bg-zinc-900 border border-brand-border p-6 rounded-lg shadow-sm space-y-6">
        <h3 className="font-Poppins font-black text-sm uppercase tracking-wider text-black border-b border-brand-border pb-3 flex items-center gap-2">
          <PanelsTopLeft size={18} /> Homepage Builder
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h4 className="font-black uppercase text-xs text-black mb-3">Available Sections</h4>
            <div className="space-y-2">
              {[
              'Hero',
              'Flash Sale',
              'Arrivals',
              'Promo Collections',
              'Trending',
              'Cotton Collection',
              'BestSellers',
              'Categories',
              'Occasions',
              'Festival Theme',
              'Instagram',
              'Story',
              'Testimonials',
              'Newsletter'
            ].map(section => (
                <div key={section} draggable onDragStart={() => setDraggedSection(section)} className="p-3 bg-gray-50 border border-gray-200 rounded cursor-move hover:border-brand-burgundy transition">
                  <span className="text-xs font-bold">{section}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-black uppercase text-xs text-black mb-3">Homepage Layout</h4>
            <div className="space-y-2 min-h-[300px] bg-gray-50 p-4 rounded border-2 border-dashed border-gray-300">
              {(globalSettings?.homepageLayout || ['Hero', 'Sponsors', 'Arrivals']).map((section, idx) => (
                <div key={idx} draggable onDragOver={(e) => e.preventDefault()} onDrop={() => {
                  if (draggedSection) {
                    const newLayout = [...(globalSettings?.homepageLayout || [])];
                    newLayout.splice(idx, 0, draggedSection);
                    setGlobalSettings({ ...globalSettings, homepageLayout: newLayout });
                    setDraggedSection(null);
                  }
                }} className="p-3 bg-white border border-brand-burgundy rounded flex items-center justify-between">
                  <span className="text-xs font-bold">{section}</span>
                  <button onClick={() => {
                    const newLayout = globalSettings?.homepageLayout?.filter((_, i) => i !== idx) || [];
                    setGlobalSettings({ ...globalSettings, homepageLayout: newLayout });
                  }} className="text-red-500 hover:text-red-700"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <button onClick={handleSaveLayout} className="bg-brand-burgundy text-white px-6 py-3 rounded-full text-xs font-bold uppercase">Save Layout</button>
      </div>
    </div>
  );
};

'use client';

import { useActionState, useState } from 'react';
import { Eye, Loader2, Megaphone, Plus, Trash2 } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { saveAnnouncementsAction, type CmsActionState } from '@/lib/cms/actions';
import {
  ANNOUNCEMENT_TYPES,
  getAnnouncementToneClasses,
  isoToLocalDateTimeInput,
  localDateTimeInputToIso,
  type AnnouncementType,
  type SiteAnnouncement,
} from '@/lib/cms/announcements';

const INITIAL_STATE: CmsActionState = { status: 'idle' };

export function AdminAnnouncementsEditor({
  initialItems,
}: {
  initialItems: SiteAnnouncement[];
}) {
  const [items, setItems] = useState<SiteAnnouncement[]>(initialItems);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(saveAnnouncementsAction, INITIAL_STATE);

  const addAnnouncement = () => {
    const id = `ann-${Date.now().toString(36)}`;
    setItems((prev) => [
      {
        id,
        title: 'New Announcement',
        content: 'Enter a clear, helpful update for RePart BD customers.',
        type: 'info',
        isPublished: false,
        startsAt: null,
        endsAt: null,
        updatedAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setPreviewId(id);
  };

  const updateItem = (id: string, patch: Partial<SiteAnnouncement>) => {
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((a) => a.id !== id));
    if (previewId === id) setPreviewId(null);
  };

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="announcementsJson" value={JSON.stringify(items)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#171717]">Customer Announcements</h2>
          <p className="text-xs text-[#77736F]">
            Stored inside <code className="font-mono">site_settings</code> (zero duplicate tables).
            Unpublished and expired notices automatically stay hidden from customers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addAnnouncement}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#A83D42]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Announcement</span>
          </button>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
          >
            {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>Save Announcements</span>
          </button>
        </div>
      </div>

      <StatusBanner state={state} radius="xl" />

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E3DC] bg-white p-10 text-center text-xs text-[#77736F]">
          <Megaphone className="mx-auto h-6 w-6 text-[#77736F]/70" aria-hidden="true" />
          <p className="mt-2 font-medium text-[#171717]">No announcements configured yet.</p>
          <p className="mt-1">Click &ldquo;Add Announcement&rdquo; to create your first draft banner.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const showPreview = previewId === item.id;
            return (
              <div
                key={item.id}
                className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-white p-5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-medium text-[#171717]">
                    <input
                      type="checkbox"
                      checked={item.isPublished}
                      onChange={(e) => updateItem(item.id, { isPublished: e.target.checked })}
                      className="h-4 w-4 accent-[#A83D42]"
                    />
                    <span>{item.isPublished ? 'Published' : 'Draft (Hidden)'}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewId(showPreview ? null : item.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] px-3 py-1 text-[11px] font-medium text-[#242323] hover:border-[#A83D42]"
                    >
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      <span>{showPreview ? 'Hide Preview' : 'Preview'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove announcement ${item.title}`}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-medium text-red-900 hover:bg-red-100"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {showPreview && (
                  <div
                    className={`rounded-xl border px-4 py-2.5 text-xs ${getAnnouncementToneClasses(
                      item.type
                    )}`}
                  >
                    <span className="font-semibold">{item.title}:</span> {item.content}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-3">
                    <label className="block font-medium text-[#242323]">Title *</label>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updateItem(item.id, { title: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#242323]">Type</label>
                    <select
                      value={item.type}
                      onChange={(e) =>
                        updateItem(item.id, { type: e.target.value as AnnouncementType })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
                    >
                      {ANNOUNCEMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-[#242323]">Content *</label>
                  <textarea
                    rows={2}
                    value={item.content}
                    onChange={(e) => updateItem(item.id, { content: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-medium text-[#242323]">
                      Start Date (Optional · Local Time)
                    </label>
                    <input
                      type="datetime-local"
                      value={isoToLocalDateTimeInput(item.startsAt)}
                      onChange={(e) =>
                        updateItem(item.id, {
                          startsAt: localDateTimeInputToIso(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#242323]">
                      Expiry Date (Optional · Local Time)
                    </label>
                    <input
                      type="datetime-local"
                      value={isoToLocalDateTimeInput(item.endsAt)}
                      onChange={(e) =>
                        updateItem(item.id, {
                          endsAt: localDateTimeInputToIso(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </form>
  );
}

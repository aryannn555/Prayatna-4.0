'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AdminHeader } from '@/components/AdminHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
} from '@/lib/actions/announcements';
import { getBusesWithStops } from '@/lib/actions/bus';
import { formatDateTime } from '@/lib/utils';
import {
  Megaphone,
  Plus,
  Pin,
  Bell,
  Trash2,
  Bus,
  Users,
  RotateCw,
  Send,
} from 'lucide-react';

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  notify: boolean;
  bus_id: string | null;
  created_at: string;
  buses: { id: string; name: string } | null;
}

interface BusOption {
  id: string;
  name: string;
}

export default function AdminAnnouncementsPage() {
  const { showToast } = useToast();

  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [buses, setBuses] = useState<BusOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal
  const [composeModalOpen, setComposeModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    body: '',
    pinned: false,
    notify: true,
    busId: '' as string,
  });

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [annData, busData] = await Promise.all([
        getAnnouncements(),
        getBusesWithStops(),
      ]);
      setAnnouncements(annData as AnnouncementItem[]);
      setBuses(busData.map((b) => ({ id: b.id, name: b.name })));
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to load announcements', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openComposeModal = () => {
    setFormData({
      title: '',
      body: '',
      pinned: false,
      notify: true,
      busId: '',
    });
    setComposeModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.body.trim()) {
      showToast('Title and body are required', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      await createAnnouncement({
        title: formData.title,
        body: formData.body,
        pinned: formData.pinned,
        notify: formData.notify,
        busId: formData.busId || null,
      });

      showToast(
        formData.notify
          ? 'Announcement published and push notification dispatched'
          : 'Announcement published',
        'success'
      );
      setComposeModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to publish announcement', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await deleteAnnouncement(deleteTarget.id);
      showToast(`Announcement deleted`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to delete announcement', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <AdminHeader
        title="Announcements"
        subtitle="Broadcast notifications and updates to participants or specific bus routes."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
            >
              <RotateCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="primary" size="sm" onClick={openComposeModal}>
              <Send className="w-4 h-4 mr-1.5" />
              Compose Announcement
            </Button>
          </div>
        }
      />

      <div className="p-8 space-y-6">
        {/* Announcements History Table */}
        <Card className="overflow-hidden">
          {isLoading ? (
            <div className="p-6">
              <TableSkeleton columns={6} rows={5} />
            </div>
          ) : announcements.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="w-12 h-12 text-muted" />}
              title="No announcements sent yet"
              description="Keep participants informed about meals, mentorship slots, submission deadlines, and bus departure updates."
              action={
                <Button variant="primary" size="sm" onClick={openComposeModal}>
                  <Plus className="w-4 h-4 mr-1.5" />
                  Compose First Announcement
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 text-center"></TableHead>
                  <TableHead className="min-w-[180px]">Title & Message</TableHead>
                  <TableHead className="w-40">Audience</TableHead>
                  <TableHead className="w-32">Push Notification</TableHead>
                  <TableHead className="min-w-[140px]">Published</TableHead>
                  <TableHead className="w-20 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {announcements.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-center">
                      {item.pinned && (
                        <div title="Pinned announcement" className="inline-block text-accent">
                          <Pin className="w-4 h-4 fill-accent" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-ink flex items-center gap-2">
                        <span>{item.title}</span>
                        {item.pinned && <Badge variant="accent">Pinned</Badge>}
                      </div>
                      <div className="text-xs text-muted mt-1 whitespace-pre-line line-clamp-2">
                        {item.body}
                      </div>
                    </TableCell>
                    <TableCell>
                      {item.buses ? (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                          <Bus className="w-3.5 h-3.5 text-accent shrink-0" />
                          <span>{item.buses.name}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs text-muted">
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          <span>All Participants</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.notify ? (
                        <Badge variant="success">Sent</Badge>
                      ) : (
                        <Badge variant="neutral">Feed Only</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted">
                      {formatDateTime(item.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="p-1.5 h-auto text-muted hover:text-danger"
                        onClick={() => setDeleteTarget(item)}
                        title="Delete Announcement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      {/* Compose Announcement Modal */}
      <Modal
        isOpen={composeModalOpen}
        onClose={() => setComposeModalOpen(false)}
        title="Compose Announcement"
        subtitle="Send an update to all hackathon participants or target a specific bus route."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <Input
            label="Announcement Title"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Dinner is served in Main Hall / Bus 2 departure delayed"
          />

          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wider">
              Message Body
            </label>
            <textarea
              required
              rows={4}
              value={formData.body}
              onChange={(e) => setFormData({ ...formData, body: e.target.value })}
              placeholder="Write the full announcement message here..."
              className="w-full px-3 py-2 bg-white border border-line rounded-small text-ink text-sm focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wider">
              Audience Filter
            </label>
            <select
              className="w-full px-3 py-2 bg-white border border-line rounded-small text-ink text-sm focus:outline-none focus:border-accent"
              value={formData.busId}
              onChange={(e) => setFormData({ ...formData, busId: e.target.value })}
            >
              <option value="">All Participants (General)</option>
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} Passengers Only
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="pinToggle"
                checked={formData.pinned}
                onChange={(e) =>
                  setFormData({ ...formData, pinned: e.target.checked })
                }
                className="w-4 h-4 text-accent border-line rounded focus:ring-accent"
              />
              <label htmlFor="pinToggle" className="text-sm text-ink select-none cursor-pointer">
                Pin to top of participant home & announcement feed
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="notifyToggle"
                checked={formData.notify}
                onChange={(e) =>
                  setFormData({ ...formData, notify: e.target.checked })
                }
                className="w-4 h-4 text-accent border-line rounded focus:ring-accent"
              />
              <label htmlFor="notifyToggle" className="text-sm text-ink select-none cursor-pointer">
                Send push notification to participant devices immediately
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setComposeModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              <Send className="w-4 h-4 mr-1.5" />
              Publish Announcement
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Announcement?"
        message={`Are you sure you want to delete the announcement "${deleteTarget?.title}"? This cannot be undone.`}
        confirmText="Delete Announcement"
        confirmVariant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

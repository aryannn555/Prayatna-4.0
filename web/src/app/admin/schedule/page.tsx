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
  getEvents,
  createEvent,
  updateEvent,
  deleteEvent,
} from '@/lib/actions/schedule';
import { formatDateTime, formatDateForInput } from '@/lib/utils';
import {
  Plus,
  Calendar,
  Edit2,
  Trash2,
  Clock,
  MapPin,
  AlertCircle,
  RotateCw,
} from 'lucide-react';

type EventKind =
  | 'checkin'
  | 'ceremony'
  | 'hacking'
  | 'break'
  | 'mentor'
  | 'judging'
  | 'other';

interface EventItem {
  id: string;
  title: string;
  location: string | null;
  day: number;
  starts_at: string;
  ends_at: string;
  kind: EventKind;
  created_at: string;
}

const KIND_BADGES: Record<
  EventKind,
  { label: string; variant: 'accent' | 'neutral' | 'success' | 'warning' | 'danger' }
> = {
  checkin: { label: 'Check-in', variant: 'neutral' },
  ceremony: { label: 'Ceremony', variant: 'accent' },
  hacking: { label: 'Hacking', variant: 'success' },
  break: { label: 'Break', variant: 'warning' },
  mentor: { label: 'Mentoring', variant: 'neutral' },
  judging: { label: 'Judging', variant: 'danger' },
  other: { label: 'Other', variant: 'neutral' },
};

export default function AdminSchedulePage() {
  const { showToast } = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all');

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    location: '',
    day: 1,
    startsAt: '',
    endsAt: '',
    kind: 'hacking' as EventKind,
  });

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await getEvents();
      setEvents(data as EventItem[]);
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to load schedule', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Unique days list
  const days = Array.from(new Set(events.map((e) => e.day))).sort((a, b) => a - b);

  const filteredEvents = events.filter((e) => {
    if (selectedDay === 'all') return true;
    return e.day === selectedDay;
  });

  const openAddModal = () => {
    setIsEditing(false);
    setEditingId(null);
    setFormData({
      title: '',
      location: '',
      day: selectedDay === 'all' ? 1 : selectedDay,
      startsAt: '',
      endsAt: '',
      kind: 'hacking',
    });
    setModalOpen(true);
  };

  const openEditModal = (event: EventItem) => {
    setIsEditing(true);
    setEditingId(event.id);
    setFormData({
      title: event.title,
      location: event.location || '',
      day: event.day,
      startsAt: formatDateForInput(event.starts_at),
      endsAt: formatDateForInput(event.ends_at),
      kind: event.kind,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      showToast('Event title is required', 'error');
      return;
    }
    if (!formData.startsAt || !formData.endsAt) {
      showToast('Start and end times are required', 'error');
      return;
    }
    if (new Date(formData.startsAt) >= new Date(formData.endsAt)) {
      showToast('End time must be after start time', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      if (isEditing && editingId) {
        await updateEvent(editingId, {
          title: formData.title,
          location: formData.location || null,
          day: Number(formData.day),
          startsAt: formData.startsAt,
          endsAt: formData.endsAt,
          kind: formData.kind,
        });
        showToast('Event updated (participants notified if time changed)', 'success');
      } else {
        await createEvent({
          title: formData.title,
          location: formData.location || null,
          day: Number(formData.day),
          startsAt: formData.startsAt,
          endsAt: formData.endsAt,
          kind: formData.kind,
        });
        showToast('Event created successfully', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to save event', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await deleteEvent(deleteTarget.id);
      showToast(`Deleted event "${deleteTarget.title}"`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to delete event', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <AdminHeader
        title="Schedule & Timeline"
        subtitle="Manage event schedule, timing, and locations. Changes broadcast automatically to participant apps."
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
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Event
            </Button>
          </div>
        }
      />

      <div className="p-8 space-y-6">
        {/* Day Tabs */}
        <div className="flex items-center gap-2 bg-white p-3 rounded-card border border-line">
          <span className="text-xs font-semibold text-muted uppercase tracking-wider mr-2">
            Filter Day:
          </span>
          <button
            onClick={() => setSelectedDay('all')}
            className={`px-4 py-1.5 rounded-pill text-sm font-medium transition-colors ${
              selectedDay === 'all'
                ? 'bg-accent text-white shadow-sm'
                : 'bg-bg text-ink hover:bg-accentSoft hover:text-accent'
            }`}
          >
            All Days ({events.length})
          </button>
          {days.map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDay(d)}
              className={`px-4 py-1.5 rounded-pill text-sm font-medium transition-colors ${
                selectedDay === d
                  ? 'bg-accent text-white shadow-sm'
                  : 'bg-bg text-ink hover:bg-accentSoft hover:text-accent'
              }`}
            >
              Day {d} ({events.filter((e) => e.day === d).length})
            </button>
          ))}
        </div>

        {/* Events Table Card */}
        <Card className="overflow-hidden">
          {isLoading ? (
            <div className="p-6">
              <TableSkeleton columns={6} rows={6} />
            </div>
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-12 h-12 text-muted" />}
              title="No events scheduled"
              description="Add schedule events such as check-in, keynotes, hacking windows, and judging sessions."
              action={
                <Button variant="primary" size="sm" onClick={openAddModal}>
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add First Event
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Day</TableHead>
                  <TableHead>Event Title</TableHead>
                  <TableHead className="w-32">Kind</TableHead>
                  <TableHead className="min-w-[140px]">Location</TableHead>
                  <TableHead className="min-w-[180px]">Timing (IST)</TableHead>
                  <TableHead className="w-28 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEvents.map((event) => {
                  const badgeInfo = KIND_BADGES[event.kind] || {
                    label: event.kind,
                    variant: 'neutral',
                  };

                  return (
                    <TableRow key={event.id}>
                      <TableCell className="font-semibold text-muted">
                        Day {event.day}
                      </TableCell>
                      <TableCell className="font-semibold text-ink">
                        {event.title}
                      </TableCell>
                      <TableCell>
                        <Badge variant={badgeInfo.variant}>{badgeInfo.label}</Badge>
                      </TableCell>
                      <TableCell className="text-muted text-sm">
                        {event.location ? (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-muted shrink-0" />
                            <span>{event.location}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted italic">TBA</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-ink">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span>
                            {formatDateTime(event.starts_at)} –{' '}
                            {new Date(event.ends_at).toLocaleTimeString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            })}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="p-1.5 h-auto text-muted hover:text-ink"
                            onClick={() => openEditModal(event)}
                            title="Edit Event"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="p-1.5 h-auto text-muted hover:text-danger"
                            onClick={() => setDeleteTarget(event)}
                            title="Delete Event"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      {/* Add / Edit Event Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEditing ? 'Edit Schedule Event' : 'Add Schedule Event'}
        subtitle={
          isEditing
            ? 'Update event details. Automatic notifications are triggered if timing or location changes.'
            : 'Create a new event in the hackathon schedule.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {isEditing && (
            <div className="p-3 bg-accentSoft border border-accentBorder rounded-small flex items-start gap-2.5 text-xs text-accent">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Push notification notice:</strong> Changing the start/end time or location of an existing event triggers a push notification to all participants.
              </span>
            </div>
          )}

          <Input
            label="Event Title"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Opening Ceremony & Hackathon Kickoff"
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wider">
                Event Type
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-line rounded-small text-ink text-sm focus:outline-none focus:border-accent"
                value={formData.kind}
                onChange={(e) =>
                  setFormData({ ...formData, kind: e.target.value as EventKind })
                }
              >
                <option value="checkin">Check-in</option>
                <option value="ceremony">Ceremony</option>
                <option value="hacking">Hacking</option>
                <option value="break">Break / Meals</option>
                <option value="mentor">Mentoring</option>
                <option value="judging">Judging</option>
                <option value="other">Other</option>
              </select>
            </div>

            <Input
              label="Day Number"
              type="number"
              min={1}
              required
              value={formData.day}
              onChange={(e) =>
                setFormData({ ...formData, day: parseInt(e.target.value) || 1 })
              }
            />
          </div>

          <Input
            label="Location"
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            placeholder="e.g. Main Auditorium, Hall A"
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Starts At (IST)"
              type="datetime-local"
              required
              value={formData.startsAt}
              onChange={(e) => setFormData({ ...formData, startsAt: e.target.value })}
            />

            <Input
              label="Ends At (IST)"
              type="datetime-local"
              required
              value={formData.endsAt}
              onChange={(e) => setFormData({ ...formData, endsAt: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {isEditing ? 'Save Changes' : 'Create Event'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Schedule Event?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmText="Delete Event"
        confirmVariant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { AdminHeader } from '@/components/AdminHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import {
  getMealSlotsWithCounts,
  toggleMealSlot,
  upsertMealSlot,
  deleteMealSlot,
  type MealSlotWithCount,
} from '@/lib/actions/passes';
import type { MealType } from '@/types/database';
import {
  Utensils,
  Plus,
  QrCode,
  CheckCircle2,
  Ban,
  Trash2,
  RotateCw,
} from 'lucide-react';

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  high_tea: 'High Tea',
  dinner: 'Dinner',
};

export default function MealsAdminPage() {
  const { showToast } = useToast();
  const [slots, setSlots] = useState<MealSlotWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [day, setDay] = useState('1');
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [label, setLabel] = useState('Breakfast');
  const [isEnabled, setIsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSlots = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getMealSlotsWithCounts();
      setSlots(data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load meal slots',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const groupedByDay = useMemo(() => {
    const map = new Map<number, MealSlotWithCount[]>();
    for (const s of slots) {
      const list = map.get(s.day) ?? [];
      list.push(s);
      map.set(s.day, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [slots]);

  const totalClaims = useMemo(
    () => slots.reduce((sum, s) => sum + s.claim_count, 0),
    [slots]
  );
  const activeSlotCount = useMemo(
    () => slots.filter((s) => s.is_enabled).length,
    [slots]
  );

  async function handleToggle(slot: MealSlotWithCount) {
    try {
      setBusyId(slot.id);
      await toggleMealSlot(slot.id, !slot.is_enabled);
      setSlots((prev) =>
        prev.map((s) =>
          s.id === slot.id ? { ...s, is_enabled: !s.is_enabled } : s
        )
      );
      showToast(
        `Day ${slot.day} ${slot.label} ${!slot.is_enabled ? 'enabled' : 'skipped'}`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update meal slot',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(slot: MealSlotWithCount) {
    try {
      setBusyId(slot.id);
      await deleteMealSlot(slot.id);
      setSlots((prev) => prev.filter((s) => s.id !== slot.id));
      showToast(`Removed Day ${slot.day} ${slot.label}`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete meal slot',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      await upsertMealSlot({
        day: Number(day),
        mealType,
        label,
        isEnabled,
      });
      showToast('Meal slot saved', 'success');
      setModalOpen(false);
      await loadSlots();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save meal slot',
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <AdminHeader
        title="Meal Passes"
        subtitle="Enable or skip meals per hackathon day. Skipped meals are hidden from participant QR passes."
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={loadSlots}
              disabled={loading}
              className="gap-2"
            >
              <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Link href="/admin/scanner?mode=meal">
              <Button variant="secondary" className="gap-2">
                <QrCode className="w-4 h-4" />
                Open QR Scanner
              </Button>
            </Link>
            <Button onClick={() => setModalOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Add / Edit Slot
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Active Meal Slots
          </p>
          <p className="text-2xl font-bold text-ink mt-1">
            {activeSlotCount}{' '}
            <span className="text-sm font-normal text-muted">
              / {slots.length} configured
            </span>
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Total Meals Served
          </p>
          <p className="text-2xl font-bold text-ink mt-1">{totalClaims}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Cost-Saving Mode
          </p>
          <p className="text-sm text-ink mt-1.5 font-medium">
            Digital QR Passes Active (No printed coupons needed)
          </p>
        </Card>
      </div>

      {loading ? (
        <Card className="p-8 text-center text-sm text-muted">
          Loading meal slots...
        </Card>
      ) : groupedByDay.length === 0 ? (
        <Card className="p-8 text-center">
          <Utensils className="w-8 h-8 text-muted mx-auto mb-2" />
          <p className="text-sm text-muted">
            No meal slots configured yet. Add your first Day 1 or Day 2 meal.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {groupedByDay.map(([dayNum, daySlots]) => (
            <Card key={dayNum} className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-lg font-bold text-ink">Day {dayNum}</h3>
                  <Badge variant="neutral">
                    {daySlots.filter((s) => s.is_enabled).length} active
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {daySlots.map((slot) => (
                  <div
                    key={slot.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      slot.is_enabled
                        ? 'border-line bg-surface'
                        : 'border-line/60 bg-[#F8F9FB] opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-ink">{slot.label}</p>
                        <p className="text-xs text-muted uppercase tracking-wider mt-0.5">
                          {slot.meal_type.replace('_', ' ')}
                        </p>
                      </div>
                      <Badge variant={slot.is_enabled ? 'success' : 'neutral'}>
                        {slot.is_enabled ? 'Active' : 'Skipped'}
                      </Badge>
                    </div>

                    <div className="mt-4 pt-3 border-t border-line flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted">Claimed</p>
                        <p className="text-lg font-bold text-ink">
                          {slot.claim_count}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant={slot.is_enabled ? 'secondary' : 'primary'}
                          disabled={busyId === slot.id}
                          onClick={() => handleToggle(slot)}
                          className="gap-1.5"
                        >
                          {slot.is_enabled ? (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              Skip
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Enable
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === slot.id}
                          onClick={() => handleDelete(slot)}
                          title="Delete meal slot"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-danger" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add or Update Meal Slot"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Hackathon Day
              </label>
              <Input
                type="number"
                min={1}
                max={10}
                value={day}
                onChange={(e) => setDay(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Meal Type
              </label>
              <select
                value={mealType}
                onChange={(e) => {
                  const next = e.target.value as MealType;
                  setMealType(next);
                  setLabel(MEAL_LABELS[next]);
                }}
                className="w-full h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="high_tea">High Tea</option>
                <option value="dinner">Dinner</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">
              Display Label
            </label>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Evening High Tea"
              required
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="rounded border-line"
            />
            Enable immediately for participants
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Slot'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

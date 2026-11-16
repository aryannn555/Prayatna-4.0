'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  getBusesWithStops,
  createBus,
  deleteBus,
  addBusStop,
  updateBusStop,
  reorderBusStops,
  deleteBusStop,
} from '@/lib/actions/bus';
import {
  Bus,
  Plus,
  ArrowUp,
  ArrowDown,
  Edit2,
  Trash2,
  MapPin,
  Clock,
  Navigation,
  RotateCw,
  Copy,
} from 'lucide-react';

interface BusStopItem {
  id: string;
  seq: number;
  name: string;
  latitude: number | null;
  longitude: number | null;
  departs_at: string | null;
}

interface BusItem {
  id: string;
  name: string;
  origin: string | null;
  created_at: string;
  stops: BusStopItem[];
}

function parseCoordinates(input: string): { lat: number; lng: number } | null {
  const trimmed = input.trim();
  const commaMatch = trimmed.match(/(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)/);
  if (commaMatch) {
    const lat = parseFloat(commaMatch[1]);
    const lng = parseFloat(commaMatch[2]);
    if (!isNaN(lat) && !isNaN(lng)) {
      return { lat, lng };
    }
  }
  const urlMatch = trimmed.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (urlMatch) {
    const lat = parseFloat(urlMatch[1]);
    const lng = parseFloat(urlMatch[2]);
    if (!isNaN(lat) && !isNaN(lng)) {
      return { lat, lng };
    }
  }
  return null;
}

export default function AdminBusPage() {
  const { showToast } = useToast();

  const [buses, setBuses] = useState<BusItem[]>([]);
  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  // Bus Modals
  const [createBusModalOpen, setCreateBusModalOpen] = useState(false);
  const [newBusName, setNewBusName] = useState('');
  const [newBusOrigin, setNewBusOrigin] = useState('');
  const [isCreatingBus, setIsCreatingBus] = useState(false);

  // Stop Modals
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [isEditingStop, setIsEditingStop] = useState(false);
  const [editingStopId, setEditingStopId] = useState<string | null>(null);
  const [isSavingStop, setIsSavingStop] = useState(false);

  // Stop Form State
  const [stopFormData, setStopFormData] = useState({
    name: '',
    departsAt: '',
    latitude: '' as string | number,
    longitude: '' as string | number,
    rawCoords: '',
  });

  // Delete State
  const [deleteBusTarget, setDeleteBusTarget] = useState<BusItem | null>(null);
  const [isDeletingBus, setIsDeletingBus] = useState(false);

  const [deleteStopTarget, setDeleteStopTarget] = useState<BusStopItem | null>(null);
  const [isDeletingStop, setIsDeletingStop] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await getBusesWithStops();
      setBuses(data as BusItem[]);
      if (data.length > 0 && !selectedBusId) {
        setSelectedBusId(data[0].id);
      }
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to load bus routes', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [selectedBusId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeBus = useMemo(
    () => buses.find((b) => b.id === selectedBusId) || buses[0] || null,
    [buses, selectedBusId]
  );

  // Create Bus
  const handleCreateBusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBusName.trim()) {
      showToast('Bus name is required', 'error');
      return;
    }
    try {
      setIsCreatingBus(true);
      const result = await createBus({
        name: newBusName,
        origin: newBusOrigin || null,
      });
      showToast(`Bus route "${newBusName}" created`, 'success');
      setCreateBusModalOpen(false);
      setNewBusName('');
      setNewBusOrigin('');
      await loadData();
      if (result.bus?.id) {
        setSelectedBusId(result.bus.id);
      }
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to create bus route', 'error');
    } finally {
      setIsCreatingBus(false);
    }
  };

  // Delete Bus
  const handleDeleteBusConfirm = async () => {
    if (!deleteBusTarget) return;
    try {
      setIsDeletingBus(true);
      await deleteBus(deleteBusTarget.id);
      showToast(`Bus route "${deleteBusTarget.name}" deleted`, 'success');
      setDeleteBusTarget(null);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to delete bus route', 'error');
    } finally {
      setIsDeletingBus(false);
    }
  };

  // Open Add Stop Modal
  const openAddStopModal = () => {
    if (!activeBus) return;
    setIsEditingStop(false);
    setEditingStopId(null);
    setStopFormData({
      name: '',
      departsAt: '',
      latitude: '',
      longitude: '',
      rawCoords: '',
    });
    setStopModalOpen(true);
  };

  // Open Edit Stop Modal
  const openEditStopModal = (stop: BusStopItem) => {
    setIsEditingStop(true);
    setEditingStopId(stop.id);
    setStopFormData({
      name: stop.name,
      departsAt: stop.departs_at || '',
      latitude: stop.latitude !== null ? stop.latitude : '',
      longitude: stop.longitude !== null ? stop.longitude : '',
      rawCoords:
        stop.latitude !== null && stop.longitude !== null
          ? `${stop.latitude}, ${stop.longitude}`
          : '',
    });
    setStopModalOpen(true);
  };

  // Coordinate paste handler
  const handleRawCoordsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setStopFormData((prev) => {
      const parsed = parseCoordinates(val);
      if (parsed) {
        return {
          ...prev,
          rawCoords: val,
          latitude: parsed.lat,
          longitude: parsed.lng,
        };
      }
      return { ...prev, rawCoords: val };
    });
  };

  // Submit Stop Form
  const handleStopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBus) return;
    if (!stopFormData.name.trim()) {
      showToast('Stop name is required', 'error');
      return;
    }

    const lat =
      stopFormData.latitude !== '' ? parseFloat(String(stopFormData.latitude)) : null;
    const lng =
      stopFormData.longitude !== '' ? parseFloat(String(stopFormData.longitude)) : null;

    try {
      setIsSavingStop(true);
      if (isEditingStop && editingStopId) {
        await updateBusStop(editingStopId, {
          name: stopFormData.name,
          departsAt: stopFormData.departsAt || null,
          latitude: lat,
          longitude: lng,
        });
        showToast('Bus stop updated', 'success');
      } else {
        const nextSeq = (activeBus.stops.length ?? 0) + 1;
        await addBusStop({
          busId: activeBus.id,
          name: stopFormData.name,
          seq: nextSeq,
          departsAt: stopFormData.departsAt || null,
          latitude: lat,
          longitude: lng,
        });
        showToast('Bus stop added to route', 'success');
      }
      setStopModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to save stop', 'error');
    } finally {
      setIsSavingStop(false);
    }
  };

  // Reorder Stops: Move Up / Down
  const handleMoveStop = async (index: number, direction: 'up' | 'down') => {
    if (!activeBus) return;
    const stopsList = [...activeBus.stops];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= stopsList.length) return;

    // Swap items
    const temp = stopsList[index];
    stopsList[index] = stopsList[targetIndex];
    stopsList[targetIndex] = temp;

    const orderedIds = stopsList.map((s) => s.id);

    try {
      // Optimistic local update
      setBuses((prev) =>
        prev.map((b) =>
          b.id === activeBus.id
            ? {
                ...b,
                stops: stopsList.map((s, idx) => ({ ...s, seq: idx + 1 })),
              }
            : b
        )
      );

      await reorderBusStops(activeBus.id, orderedIds);
      showToast('Route stop sequence updated', 'success');
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to reorder stops', 'error');
      await loadData();
    }
  };

  // Delete Stop
  const handleDeleteStopConfirm = async () => {
    if (!deleteStopTarget) return;
    try {
      setIsDeletingStop(true);
      await deleteBusStop(deleteStopTarget.id);
      showToast(`Stop "${deleteStopTarget.name}" deleted`, 'success');
      setDeleteStopTarget(null);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to delete stop', 'error');
    } finally {
      setIsDeletingStop(false);
    }
  };

  return (
    <div>
      <AdminHeader
        title="Bus Routes & Stops"
        subtitle="Configure hackathon transport routes, boarding stops, departure schedules, and GPS coordinates for offline map rendering."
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
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateBusModalOpen(true)}
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Add Bus Route
            </Button>
          </div>
        }
      />

      <div className="p-8 space-y-6">
        {/* Bus Selector Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-card border border-line">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider mr-2">
              Select Bus:
            </span>
            {isLoading ? (
              <div className="h-9 w-28 bg-line animate-pulse rounded-pill" />
            ) : buses.length === 0 ? (
              <span className="text-sm text-muted">No bus routes configured</span>
            ) : (
              buses.map((bus) => (
                <button
                  key={bus.id}
                  onClick={() => setSelectedBusId(bus.id)}
                  className={`px-4 py-1.5 rounded-pill text-sm font-medium transition-colors ${
                    activeBus?.id === bus.id
                      ? 'bg-accent text-white shadow-sm'
                      : 'bg-bg text-ink hover:bg-accentSoft hover:text-accent'
                  }`}
                >
                  {bus.name}
                </button>
              ))
            )}
          </div>

          {activeBus && (
            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                size="sm"
                onClick={openAddStopModal}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Add Stop to {activeBus.name}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted hover:text-danger"
                onClick={() => setDeleteBusTarget(activeBus)}
              >
                <Trash2 className="w-4 h-4 mr-1.5" />
                Delete Route
              </Button>
            </div>
          )}
        </div>

        {/* Bus Details & Stops Table */}
        {!activeBus ? (
          <Card className="overflow-hidden">
            <EmptyState
              icon={<Bus className="w-12 h-12 text-muted" />}
              title="No bus routes created yet"
              description="Create bus transport routes to help participants view route polylines and track stops in the companion app."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setCreateBusModalOpen(true)}
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add First Bus
                </Button>
              }
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="p-4 bg-bg border-b border-line flex items-center justify-between">
              <div>
                <h3 className="font-bold text-ink text-base">{activeBus.name}</h3>
                <p className="text-xs text-muted">
                  {activeBus.origin ? `Origin: ${activeBus.origin}` : 'No origin specified'} •{' '}
                  {activeBus.stops.length} ordered stops
                </p>
              </div>
              <Badge variant="neutral">
                {activeBus.stops.filter((s) => s.latitude && s.longitude).length} mapped coordinates
              </Badge>
            </div>

            {activeBus.stops.length === 0 ? (
              <EmptyState
                icon={<MapPin className="w-12 h-12 text-muted" />}
                title="No stops configured for this bus"
                description="Add stops with departure timings and GPS coordinates. The participant app will generate an equirectangular route map polyline automatically."
                action={
                  <Button variant="primary" size="sm" onClick={openAddStopModal}>
                    <Plus className="w-4 h-4 mr-1.5" />
                    Add Stop
                  </Button>
                }
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16 text-center">Seq</TableHead>
                    <TableHead className="min-w-[180px]">Stop Name</TableHead>
                    <TableHead className="w-36">Departs At</TableHead>
                    <TableHead className="min-w-[180px]">GPS Coordinates</TableHead>
                    <TableHead className="w-32 text-center">Order</TableHead>
                    <TableHead className="w-24 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeBus.stops.map((stop, index) => {
                    const hasCoords =
                      stop.latitude !== null && stop.longitude !== null;

                    return (
                      <TableRow key={stop.id}>
                        <TableCell className="text-center font-bold text-muted">
                          #{stop.seq}
                        </TableCell>
                        <TableCell className="font-semibold text-ink">
                          {stop.name}
                        </TableCell>
                        <TableCell>
                          {stop.departs_at ? (
                            <div className="flex items-center gap-1.5 text-xs text-ink">
                              <Clock className="w-3.5 h-3.5 text-muted shrink-0" />
                              <span>{stop.departs_at}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted italic">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {hasCoords ? (
                            <div className="flex items-center gap-1.5 text-xs text-muted font-mono">
                              <Navigation className="w-3.5 h-3.5 text-accent shrink-0" />
                              <span>
                                {stop.latitude?.toFixed(5)}, {stop.longitude?.toFixed(5)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-warning font-medium">
                              No coordinates
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="p-1 h-auto text-muted hover:text-ink disabled:opacity-30"
                              disabled={index === 0}
                              onClick={() => handleMoveStop(index, 'up')}
                              title="Move Stop Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="p-1 h-auto text-muted hover:text-ink disabled:opacity-30"
                              disabled={index === activeBus.stops.length - 1}
                              onClick={() => handleMoveStop(index, 'down')}
                              title="Move Stop Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="p-1.5 h-auto text-muted hover:text-ink"
                              onClick={() => openEditStopModal(stop)}
                              title="Edit Stop"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="p-1.5 h-auto text-muted hover:text-danger"
                              onClick={() => setDeleteStopTarget(stop)}
                              title="Delete Stop"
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
        )}
      </div>

      {/* Add Bus Route Modal */}
      <Modal
        isOpen={createBusModalOpen}
        onClose={() => setCreateBusModalOpen(false)}
        title="Add Bus Route"
        subtitle="Create a new transport route option for participants."
      >
        <form onSubmit={handleCreateBusSubmit} className="space-y-4">
          <Input
            label="Route Name"
            required
            value={newBusName}
            onChange={(e) => setNewBusName(e.target.value)}
            placeholder="e.g. Bus 1 (North Campus Express)"
          />

          <Input
            label="Origin / Route Summary (optional)"
            value={newBusOrigin}
            onChange={(e) => setNewBusOrigin(e.target.value)}
            placeholder="e.g. From Railway Station via Main Ring Road"
          />

          <div className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateBusModalOpen(false)}
              disabled={isCreatingBus}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isCreatingBus}>
              Create Bus
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Bus Stop Modal */}
      <Modal
        isOpen={stopModalOpen}
        onClose={() => setStopModalOpen(false)}
        title={isEditingStop ? 'Edit Bus Stop' : 'Add Stop to Route'}
        subtitle={
          isEditingStop
            ? 'Update stop details and coordinates.'
            : `Add an ordered boarding stop to ${activeBus?.name}.`
        }
      >
        <form onSubmit={handleStopSubmit} className="space-y-4">
          <Input
            label="Stop Name"
            required
            value={stopFormData.name}
            onChange={(e) =>
              setStopFormData({ ...stopFormData, name: e.target.value })
            }
            placeholder="e.g. City Central Metro Station, Gate 2"
          />

          <Input
            label="Scheduled Departure Time (optional)"
            type="text"
            value={stopFormData.departsAt}
            onChange={(e) =>
              setStopFormData({ ...stopFormData, departsAt: e.target.value })
            }
            placeholder="e.g. 07:45 AM or 07:45"
          />

          {/* Coordinate Quick-Paste */}
          <div className="p-3 bg-accentSoft border border-accentBorder rounded-small space-y-2">
            <label className="block text-xs font-semibold text-accent uppercase tracking-wider">
              Paste Google Maps Coordinates or URL
            </label>
            <input
              type="text"
              value={stopFormData.rawCoords}
              onChange={handleRawCoordsChange}
              placeholder="e.g. 22.7196, 75.8577 or paste Google Maps URL"
              className="w-full px-3 py-1.5 bg-white border border-accentBorder rounded-small text-ink text-xs focus:outline-none focus:border-accent"
            />
            <p className="text-[11px] text-muted">
              Pasting coordinates automatically fills Latitude and Longitude below.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Latitude"
              type="number"
              step="any"
              value={stopFormData.latitude}
              onChange={(e) =>
                setStopFormData({ ...stopFormData, latitude: e.target.value })
              }
              placeholder="e.g. 22.7196"
            />

            <Input
              label="Longitude"
              type="number"
              step="any"
              value={stopFormData.longitude}
              onChange={(e) =>
                setStopFormData({ ...stopFormData, longitude: e.target.value })
              }
              placeholder="e.g. 75.8577"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStopModalOpen(false)}
              disabled={isSavingStop}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSavingStop}>
              {isEditingStop ? 'Save Changes' : 'Add Stop'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Bus Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteBusTarget}
        title="Delete Bus Route?"
        message={`Are you sure you want to delete "${deleteBusTarget?.name}" and all its associated stops?`}
        confirmText="Delete Route"
        confirmVariant="danger"
        isLoading={isDeletingBus}
        onConfirm={handleDeleteBusConfirm}
        onClose={() => setDeleteBusTarget(null)}
      />

      {/* Delete Stop Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteStopTarget}
        title="Delete Stop?"
        message={`Are you sure you want to delete stop "${deleteStopTarget?.name}" from this route?`}
        confirmText="Delete Stop"
        confirmVariant="danger"
        isLoading={isDeletingStop}
        onConfirm={handleDeleteStopConfirm}
        onClose={() => setDeleteStopTarget(null)}
      />
    </div>
  );
}

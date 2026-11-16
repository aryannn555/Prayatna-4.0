import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertTriangle } from 'lucide-react';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
  confirmVariant?: 'danger' | 'primary';
  loading?: boolean;
  isLoading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant,
  confirmVariant,
  loading,
  isLoading,
}: ConfirmDialogProps) {
  const resolvedVariant = confirmVariant || variant || 'danger';
  const resolvedLoading = isLoading !== undefined ? isLoading : loading || false;
  const resolvedDesc = message || description || '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="sm"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={resolvedLoading}
          >
            {cancelText}
          </Button>
          <Button
            variant={resolvedVariant}
            onClick={onConfirm}
            loading={resolvedLoading}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${
            resolvedVariant === 'danger'
              ? 'bg-danger-soft text-danger'
              : 'bg-accent-soft text-accent'
          }`}
        >
          <AlertTriangle className="w-5 h-5 stroke-[1.8]" />
        </div>
        <p className="text-sm text-ink leading-relaxed">{resolvedDesc}</p>
      </div>
    </Modal>
  );
}

'use client';

import { useState, useCallback } from 'react';

export type OperationalPriority = 
  | "INFO"
  | "SUGGESTION"
  | "IMPORTANT"
  | "CRITICAL";

export type OperationalEventType = 
  | "CLIENT_ARRIVED"
  | "LONG_WAIT"
  | "PROFESSIONAL_AVAILABLE"
  | "APPOINTMENT_DELAYED"
  | "SCHEDULE_CONFLICT"
  | "PAYMENT_PENDING"
  | "PROFESSIONAL_ABSENT"
  | "OPERATION_BLOCKED";

export interface OperationalContextEvent {
  id: string;
  type: OperationalEventType;
  priority: OperationalPriority;
  title: string;
  description: string;
  createdAt: string;
  relatedClientId?: string;
  relatedProfessionalId?: string;
  primaryAction?: {
    label: string;
    action: string;
  };
  secondaryAction?: {
    label: string;
    action: string;
  };
  dismissible: boolean;
  resolved: boolean;
}

export function useOperationalEvents(triggerAttention: () => void) {
    const [events, setEvents] = useState<OperationalContextEvent[]>([]);

    const addEvent = useCallback((newEvent: Omit<OperationalContextEvent, 'id' | 'createdAt' | 'resolved'>) => {
        const event: OperationalContextEvent = {
            ...newEvent,
            id: Math.random().toString(36).substr(2, 9),
            createdAt: new Date().toISOString(),
            resolved: false,
        };

        setEvents((prev) => [...prev, event]);

        if (event.priority === 'CRITICAL') {
            triggerAttention();
        }
    }, [triggerAttention]);

    const resolveEvent = useCallback((id: string) => {
        setEvents((prev) => prev.map(e => e.id === id ? { ...e, resolved: true } : e));
    }, []);

    const dismissEvent = useCallback((id: string) => {
        setEvents((prev) => prev.filter(e => e.id !== id));
    }, []);

    const getActiveEvents = useCallback(() => {
        return events.filter(e => !e.resolved);
    }, [events]);

    return {
        events,
        addEvent,
        resolveEvent,
        dismissEvent,
        getActiveEvents,
    };
}

import { reactive } from 'vue';
import { translateServerError } from '@/i18n';
import { react } from '@/utils/Mascot';

export type ToastType = 'success' | 'error' | 'info';

export interface Toast {
	id: number;
	type: ToastType;
	message: string;
}

const DURATION_MS = 4000;
let nextId = 1;

export const toasts = reactive<Toast[]>([]);

export const dismissToast = (id: number): void => {
	const index = toasts.findIndex((entry) => entry.id === id);
	if (index !== -1) {
		toasts.splice(index, 1);
	}
};

const push = (type: ToastType, message: string): void => {
	const id = nextId++;
	toasts.push({ id, type, message });
	if (type === 'success') {
		react('jump', 'excited');
	} else if (type === 'error') {
		react('shake', 'sad');
	}
	setTimeout(() => dismissToast(id), DURATION_MS);
};

export const toast = {
	success: (message: string) => push('success', message),
	// Every server/socket error ends up here, so this is the one place to translate them.
	error: (message: string) => push('error', translateServerError(message)),
	info: (message: string) => push('info', message),
};

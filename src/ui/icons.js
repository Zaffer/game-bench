const I = {
  mortar: '<path d="M5 21h14M8 20 15 5l4 2-7 14M12 13l-5 2"/><path d="M17 2v2M21 4l-1.500 1M13 2l1 1.500"/>', gunrun: '<path d="M12 2v13M12 7 3 12v2l9-2 9 2v-2zM9 18l3-2 3 2M7 20v2M12 20v2M17 20v2"/>', sentry: '<path d="M6 8h9v5H6zM15 10h7M10 13v3M4 21l6-5 6 5M10 16v5"/>', resupply: '<path d="M3 9c0-9 18-9 18 0L12 15zM3 9h18M9 15h6v6H9z"/>',
  frag: '<path d="M8 10a5.500 6 0 1 0 8 0M9 9h6V6H9zM12 6V4h5l2 5"/>', chute: '<path d="M3 11c0-11 18-11 18 0-3-2-6-2-9 0-3-2-6-2-9 0zM3 11l9 10 9-10M12 11v10"/>', star: '<path d="m12 3 2.700 6 6.300.600-4.800 4.300 1.400 6.300L12 17l-5.600 3.200 1.400-6.300L3 9.600 9.300 9z"/>', lock: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>',
};
export const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${I[n] ?? ''}</svg>`;

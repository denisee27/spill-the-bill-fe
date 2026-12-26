// Shared import so the router's lazy page and the card's hover/touch preload hit the same chunk.
export const loadProductPage = () => import('./pages/ProductPage');

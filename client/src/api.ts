type RequestOptions = {
  method?: string;
  body?: string;
  headers?: Record<string, string>;
};

async function req<T = any>(path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { const j: any = await res.json(); msg = j.error || msg; } catch {}
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  gameCharacters: () => req('/api/game/characters'),
  gameEquipment: () => req('/api/game/equipment'),
  saveGameCharacter: (data: any) => req('/api/game/characters', { method: 'POST', body: JSON.stringify(data) }),
  saveGameEquipment: (data: any) => req('/api/game/equipment', { method: 'POST', body: JSON.stringify(data) }),
  ownedCharacters: () => req('/api/owned/characters'),
  saveOwnedCharacter: (gameCharacterId: string | number, data: any) => req(`/api/owned/characters/${encodeURIComponent(gameCharacterId)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteOwnedCharacter: (gameCharacterId: string | number) => req(`/api/owned/characters/${encodeURIComponent(gameCharacterId)}`, { method: 'DELETE' }),
  ownedEquipment: () => req('/api/owned/equipment'),
  addOwnedEquipment: (data: any) => req('/api/owned/equipment', { method: 'POST', body: JSON.stringify(data) }),
  saveOwnedEquipment: (id: number | string, data: any) => req(`/api/owned/equipment/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteOwnedEquipment: (id: number | string) => req(`/api/owned/equipment/${id}`, { method: 'DELETE' }),
  recommendations: (ownedCharacterId: number | string) => req(`/api/recommendations?ownedCharacterId=${ownedCharacterId}`),
  insights: () => req('/api/insights'),
  wishlist: () => req('/api/wishlist'),
  saveWishlist: (gameCharacterId: string | number, data: any) => req(`/api/wishlist/${encodeURIComponent(gameCharacterId)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteWishlist: (gameCharacterId: string | number) => req(`/api/wishlist/${encodeURIComponent(gameCharacterId)}`, { method: 'DELETE' }),
  banners: () => req('/api/banners'),
  addBanner: (data: any) => req('/api/banners', { method: 'POST', body: JSON.stringify(data) }),
  saveBanner: (id: number | string, data: any) => req(`/api/banners/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBanner: (id: number | string) => req(`/api/banners/${id}`, { method: 'DELETE' }),
  gachaProfile: () => req('/api/gacha/profile'),
  saveGachaProfile: (data: any) => req('/api/gacha/profile', { method: 'PUT', body: JSON.stringify(data) }),
  teams: () => req('/api/teams'),
  addTeam: (data: any) => req('/api/teams', { method: 'POST', body: JSON.stringify(data) }),
  saveTeam: (id: number | string, data: any) => req(`/api/teams/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTeam: (id: number | string) => req(`/api/teams/${id}`, { method: 'DELETE' }),
  importTeamCode: (code: string) => req('/api/import/team-code', { method: 'POST', body: JSON.stringify({ code }) }),
};

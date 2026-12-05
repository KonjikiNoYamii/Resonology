async function req(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { const j = await res.json(); msg = j.error || msg; } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  gameCharacters: () => req('/api/game/characters'),
  gameEquipment: () => req('/api/game/equipment'),
  saveGameCharacter: (data) => req('/api/game/characters', { method: 'POST', body: JSON.stringify(data) }),
  saveGameEquipment: (data) => req('/api/game/equipment', { method: 'POST', body: JSON.stringify(data) }),
  ownedCharacters: () => req('/api/owned/characters'),
  saveOwnedCharacter: (gameCharacterId, data) => req(`/api/owned/characters/${encodeURIComponent(gameCharacterId)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteOwnedCharacter: (gameCharacterId) => req(`/api/owned/characters/${encodeURIComponent(gameCharacterId)}`, { method: 'DELETE' }),
  ownedEquipment: () => req('/api/owned/equipment'),
  addOwnedEquipment: (data) => req('/api/owned/equipment', { method: 'POST', body: JSON.stringify(data) }),
  saveOwnedEquipment: (id, data) => req(`/api/owned/equipment/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteOwnedEquipment: (id) => req(`/api/owned/equipment/${id}`, { method: 'DELETE' }),
  recommendations: (ownedCharacterId) => req(`/api/recommendations?ownedCharacterId=${ownedCharacterId}`),
  insights: () => req('/api/insights'),
  wishlist: () => req('/api/wishlist'),
  saveWishlist: (gameCharacterId, data) => req(`/api/wishlist/${encodeURIComponent(gameCharacterId)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteWishlist: (gameCharacterId) => req(`/api/wishlist/${encodeURIComponent(gameCharacterId)}`, { method: 'DELETE' }),
  banners: () => req('/api/banners'),
  addBanner: (data) => req('/api/banners', { method: 'POST', body: JSON.stringify(data) }),
  saveBanner: (id, data) => req(`/api/banners/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBanner: (id) => req(`/api/banners/${id}`, { method: 'DELETE' }),
  gachaProfile: () => req('/api/gacha/profile'),
  saveGachaProfile: (data) => req('/api/gacha/profile', { method: 'PUT', body: JSON.stringify(data) }),
  teams: () => req('/api/teams'),
  addTeam: (data) => req('/api/teams', { method: 'POST', body: JSON.stringify(data) }),
  saveTeam: (id, data) => req(`/api/teams/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTeam: (id) => req(`/api/teams/${id}`, { method: 'DELETE' }),
  importTeamCode: (code) => req('/api/import/team-code', { method: 'POST', body: JSON.stringify({ code }) }),
};

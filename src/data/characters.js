// Character looks (palette + style) for player skins, Fê, NPCs, enemies and bosses.
const base = { skin: '#c48a5f', hair: '#2a1d18', hairStyle: 'short', eyes: '#1a1214', top: '#1c1b22', topStyle: 'hoodie', accent: '#b9b7c4', pants: '#262b3b', pantsStyle: 'jeans', shoes: '#e9e6ec' };
const mk = (key, o) => ({ ...base, ...o, key });

// GUI — base look follows the reference sheet: messy dark hair, tan skin, black hoodie, dark jeans, white sneakers, earring.
const guiBase = { skin: '#c3855a', hair: '#2b1d17', hairStyle: 'messy', brows: '#1b1210', earring: true, top: '#19181e', topStyle: 'hoodie', accent: '#a9a7b4', pants: '#222839', shoes: '#ebe8ee' };
export const GUI_SKINS = {
  casual: mk('gui_casual', { ...guiBase }),
  formal: mk('gui_formal', { ...guiBase, top: '#15141a', topStyle: 'suit', accent: '#1d1c24', pants: '#15141a', pantsStyle: 'suit', shoes: '#1a1a1f' }),
  urbano: mk('gui_urbano', { ...guiBase, top: '#5a5d66', topStyle: 'jacket', accent: '#e8e4dc', pants: '#3b3f2f', shoes: '#f0eee8' }),
  investigador: mk('gui_invest', { ...guiBase, top: '#6b5034', topStyle: 'coat', accent: '#3a2a1a', pants: '#2a2622', shoes: '#3a2a20' }),
  sombrio: mk('gui_sombrio', { ...guiBase, top: '#0f0e12', topStyle: 'hoodie', accent: '#c4303a', pants: '#111015', shoes: '#c4303a' }),
  especial: mk('gui_especial', { ...guiBase, top: '#4a2775', topStyle: 'jacket', accent: '#ff8fc0', pants: '#1d1830', shoes: '#ff8fc0' }),
  casamento: mk('gui_casamento', { ...guiBase, top: '#101014', topStyle: 'tux', accent: '#0b0b0e', pants: '#101014', pantsStyle: 'suit', shoes: '#0d0d10' }),
};

// FÊ — long blonde hair with blue tips, bangs, silver clip, hoops, black crop top, ripped jeans.
const feBase = { skin: '#e0ae8c', hair: '#dcb06c', hairTip: '#5d88c6', hairStyle: 'long', eyes: '#2a2230', lashes: true, blush: '#e8909a', hoops: true, clip: true, smile: true, top: '#17161b', topStyle: 'crop', pants: '#232838', pantsStyle: 'ripped', shoes: '#ebe8ee', accent: '#17161b' };
export const FE = {
  casual: mk('fe_casual', feBase),
  worried: mk('fe_worried', { ...feBase, smile: false }),
  closed: mk('fe_closed', { ...feBase, smile: 'closed' }),
  dress: mk('fe_dress', { ...feBase, top: '#5a1a2e', topStyle: 'dress', pants: '#5a1a2e', pantsStyle: 'gown', shoes: '#2a1018' }),
  bride: mk('fe_bride', { ...feBase, top: '#f4f1f6', topStyle: 'dress', pants: '#f4f1f6', pantsStyle: 'gown', shoes: '#f4f1f6', accent: '#ffffff' }),
};

export const NPC_LOOKS = {
  rafa: mk('rafa', { skin: '#a8714c', hair: '#3a2a1e', hairStyle: 'short', top: '#2f4a3a', topStyle: 'jacket', accent: '#d8d2c4', pants: '#2c3040', brows: '#2a1a12' }),
  lucia: mk('lucia', { skin: '#8a5a3c', hair: '#4a3a34', hairStyle: 'bun', top: '#7a3c48', topStyle: 'jacket', accent: '#efe6da', pants: '#3a3038', pantsStyle: 'skirt', shoes: '#2a2228', smile: true }),
  jorge: mk('jorge', { skin: '#c99872', hair: '#9a9590', hairStyle: 'bald', beard: '#8e8a86', top: '#4a3a2a', topStyle: 'vest', accent: '#6e5a44', pants: '#2e2a26', shoes: '#2a2420' }),
  marta: mk('marta', { skin: '#b87d58', hair: '#1c1416', hairStyle: 'ponytail', top: '#2e3442', topStyle: 'coat', accent: '#c9a35a', pants: '#1e212a', shoes: '#18181c', brows: '#1c1416' }),
  bia: mk('bia', { skin: '#7a4c34', hair: '#7b4fd0', hairStyle: 'curly', top: '#d7c25a', topStyle: 'tank', pants: '#3a5a8a', shoes: '#f0ece4', smile: true }),
  ze: mk('ze', { skin: '#9a6a4a', hair: '#bdb8b2', hairStyle: 'short', beard: '#d2cec8', top: '#4a5236', topStyle: 'jacket', accent: '#6b6250', pants: '#33302a', shoes: '#2a2622' }),
  leo: mk('leo', { skin: '#8a5a3c', hair: '#1a1412', hairStyle: 'cap', capColor: '#a8282e', top: '#a8282e', topStyle: 'hoodie', accent: '#eee', pants: '#2a2e3a' }),
  heitor: mk('heitor', { skin: '#d6a585', hair: '#8a7050', hairStyle: 'short', glasses: '#2a2a30', top: '#5a5450', topStyle: 'suit', accent: '#2a3a5a', pants: '#3a3632' }),
  padre: mk('padre', { skin: '#c99872', hair: '#cfcac4', hairStyle: 'short', top: '#14141a', topStyle: 'suit', accent: '#f4f4f4', pants: '#14141a', shoes: '#111' }),
  guest1: mk('guest1', { skin: '#e2b48e', hair: '#6a3a22', hairStyle: 'long', top: '#3a5a8a', topStyle: 'dress', pants: '#3a5a8a', pantsStyle: 'gown', smile: true, lashes: true }),
  guest2: mk('guest2', { skin: '#9a6a4a', hair: '#1a1412', hairStyle: 'short', top: '#2a2a34', topStyle: 'suit', accent: '#8a2a3a', pants: '#2a2a34', pantsStyle: 'suit', shoes: '#111' }),
  guest3: mk('guest3', { skin: '#d6a585', hair: '#c9a060', hairStyle: 'bun', top: '#8a4a6a', topStyle: 'dress', pants: '#8a4a6a', pantsStyle: 'gown', smile: true, lashes: true }),
  civ1: mk('civ1', { skin: '#c48a5f', hair: '#3a2a20', top: '#3a4a5a', topStyle: 'jacket', accent: '#ccc', pants: '#2a2a30' }),
  civ2: mk('civ2', { skin: '#e0ae8c', hair: '#5a3a24', hairStyle: 'ponytail', top: '#6a3a4a', topStyle: 'jacket', accent: '#ddd', pants: '#2a2a3a', lashes: true }),
  civ3: mk('civ3', { skin: '#7a4c34', hair: '#111', hairStyle: 'short', top: '#5a5a2a', topStyle: 'tank', pants: '#2a2a30' }),
  cop: mk('cop', { skin: '#b87d58', hair: '#111', hairStyle: 'cap', capColor: '#1e2a44', top: '#24304a', topStyle: 'vest', accent: '#1a2236', pants: '#1a2236', shoes: '#111' }),
};

const thugBase = { hairStyle: 'hood', hood: '#2a2a33', mask: '#0e0e12', top: '#2a2a33', topStyle: 'hoodie', accent: '#55555f', pants: '#1c1e26', shoes: '#2e2e36', skin: '#b07a55' };
export const ENEMY_LOOKS = {
  capanga: mk('capanga', thugBase),
  batedor: mk('batedor', { ...thugBase, hood: '#1f2a2a', top: '#1f2a2a', accent: '#3a5a5a', shoes: '#4a8a8a' }),
  brutamontes: mk('brutamontes', { skin: '#a8714c', hairStyle: 'bald', mask: '#121216', top: '#3a3a40', topStyle: 'tank', pants: '#22242c', shoes: '#18181c', big: true }),
  atirador: mk('atirador', { ...thugBase, hairStyle: 'cap', capColor: '#141418', hair: '#111', top: '#30303a', topStyle: 'jacket', accent: '#5a1a1e' }),
  escudeiro: mk('escudeiro', { ...thugBase, hood: '#222838', top: '#2b3346', topStyle: 'vest', accent: '#46526e', big: true }),
  sombra: mk('sombra', { ...thugBase, hood: '#0c0b10', top: '#0c0b10', accent: '#2a0a10', pants: '#0c0b10', shoes: '#0c0b10', glow: '#ff3344' }),
  medico: mk('medico', { ...thugBase, hood: '#3a4a44', top: '#3a4a44', topStyle: 'vest', accent: '#d8e8e0', shoes: '#ddd' }),
  executor: mk('executor', { ...thugBase, hood: '#1a1418', mask: '#5a0e16', top: '#1a1418', topStyle: 'vest', accent: '#b58a3a', glow: '#ffb347', big: true }),
};
export const BOSS_LOOKS = {
  brutus: mk('brutus', { skin: '#9a6444', hairStyle: 'bald', beard: '#2a1a12', top: '#4a2a1e', topStyle: 'vest', accent: '#2a1a14', pants: '#22242c', shoes: '#18181c', big: true, brows: '#2a1a12' }),
  navalha: mk('navalha', { skin: '#d0a080', hair: '#a8282e', hairStyle: 'ponytail', mask: '#141418', top: '#18171d', topStyle: 'jacket', accent: '#a8282e', pants: '#141418', shoes: '#141418', lashes: true }),
  ferro: mk('ferro', { skin: '#b07a55', hair: '#6a6660', hairStyle: 'slick', beard: '#5a5650', top: '#3a2a22', topStyle: 'coat', accent: '#1a1210', pants: '#1c1a18', shoes: '#141210', big: true, brows: '#3a3632' }),
  corvo: mk('corvo', { skin: '#c99872', hair: '#0e0e14', hairStyle: 'long', glasses: '#6a1a22', top: '#101016', topStyle: 'coat', accent: '#3a1a2a', pants: '#0e0e14', shoes: '#0e0e14' }),
  cinza: mk('cinza', { skin: '#b8a090', hair: '#e8e6ee', hairStyle: 'white', glow: '#ff3344', top: '#1c1418', topStyle: 'coat', accent: '#6a1a22', pants: '#141016', shoes: '#141016', brows: '#d8d6de' }),
  valen: mk('valen', { skin: '#d6b090', hair: '#3a3540', hairStyle: 'slick', top: '#4a1424', topStyle: 'suit', accent: '#c9a35a', pants: '#1c1218', pantsStyle: 'suit', shoes: '#0e0a0c', brows: '#2a2530' }),
  valen2: mk('valen2', { skin: '#d6b090', hair: '#3a3540', hairStyle: 'slick', top: '#1c0a10', topStyle: 'suit', accent: '#ff3344', pants: '#120a0e', pantsStyle: 'suit', shoes: '#0e0a0c', glow: '#ff3344', brows: '#2a2530' }),
};

// Skill tree: 5 categories. 1 skill point per level (29 total) vs ~45 ranks available => real build choices.
// type: passive | active (HAB 1/2 slots) | ultimate (one equipped)
export const SKILL_CATS = ['COMBATE', 'DEFESA', 'MOBILIDADE', 'ESPECIAL', 'ULTIMATE'];
export const SKILLS = {
  // ---------------- COMBATE ----------------
  c_forca: { cat: 'COMBATE', name: 'Punhos Firmes', icon: '✊', type: 'passive', max: 3, lvl: 1, desc: (r) => `+${r * 8}% de dano em todos os ataques.` },
  c_critico: { cat: 'COMBATE', name: 'Olho Clínico', icon: '🎯', type: 'passive', max: 3, lvl: 3, req: 'c_forca', desc: (r) => `+${r * 4}% chance de crítico, +${r * 10}% dano crítico.` },
  c_combo: { cat: 'COMBATE', name: 'Sequência Final', icon: '⛓', type: 'passive', max: 2, lvl: 4, desc: (r) => `Finalizador do combo (A→A→A→PESADO) causa +${r * 30}% de dano e atordoa.` },
  a_investida: { cat: 'COMBATE', name: 'Investida', icon: '⚡', type: 'active', max: 3, lvl: 2, cost: 20, cd: 5, desc: (r) => `Avança em linha reta atingindo todos no caminho (${140 + r * 40}% de dano). Energia 20.` },
  a_rajada: { cat: 'COMBATE', name: 'Rajada', icon: '🥊', type: 'active', max: 3, lvl: 9, req: 'a_investida', cost: 30, cd: 8, desc: (r) => `Sequência de 6 socos rápidos (${50 + r * 15}% cada). Energia 30.` },
  // ---------------- DEFESA ----------------
  d_pele: { cat: 'DEFESA', name: 'Couro Grosso', icon: '🧥', type: 'passive', max: 3, lvl: 1, desc: (r) => `Reduz o dano recebido em ${r * 6}%.` },
  d_parry: { cat: 'DEFESA', name: 'Contra-Ataque', icon: '🛡', type: 'passive', max: 2, lvl: 3, desc: (r) => `Janela de bloqueio perfeito +${r * 40}ms e contra-ataque +${r * 50}% de dano.` },
  a_folego: { cat: 'DEFESA', name: 'Segundo Fôlego', icon: '💚', type: 'active', max: 2, lvl: 6, cost: 35, cd: 22, desc: (r) => `Recupera ${20 + r * 8}% do HP. Energia 35.` },
  d_determinacao: { cat: 'DEFESA', name: 'Determinação', icon: '❣', type: 'passive', max: 2, lvl: 12, req: 'd_pele', desc: (r) => `Rouba ${r * 3}% do dano causado como HP.` },
  // ---------------- MOBILIDADE ----------------
  m_agil: { cat: 'MOBILIDADE', name: 'Pés Leves', icon: '👟', type: 'passive', max: 3, lvl: 1, desc: (r) => `+${r * 5}% velocidade de movimento.` },
  m_folego: { cat: 'MOBILIDADE', name: 'Fôlego', icon: '💨', type: 'passive', max: 2, lvl: 4, desc: (r) => `Recarga da esquiva -${r * 15}%.` },
  m_perfeita: { cat: 'MOBILIDADE', name: 'Esquiva Perfeita', icon: '⏳', type: 'passive', max: 1, lvl: 5, req: 'm_agil', desc: () => 'Esquivar no último instante desacelera o tempo e garante crítico no próximo golpe.' },
  a_passo: { cat: 'MOBILIDADE', name: 'Passo Sombrio', icon: '👣', type: 'active', max: 2, lvl: 14, req: 'm_perfeita', cost: 25, cd: 7, desc: (r) => `Teleporta para as costas do alvo e golpeia (${180 + r * 40}%). Energia 25.` },
  // ---------------- ESPECIAL ----------------
  s_foco: { cat: 'ESPECIAL', name: 'Foco', icon: '🔋', type: 'passive', max: 3, lvl: 1, desc: (r) => `+${r * 15}% regeneração de energia.` },
  a_giro: { cat: 'ESPECIAL', name: 'Giro', icon: '🌀', type: 'active', max: 3, lvl: 3, cost: 25, cd: 6, desc: (r) => `Golpe giratório que atinge tudo ao redor (${120 + r * 30}%) e empurra. Energia 25.` },
  a_intimidar: { cat: 'ESPECIAL', name: 'Intimidar', icon: '😤', type: 'active', max: 2, lvl: 10, req: 'a_giro', cost: 30, cd: 15, desc: (r) => `Atordoa inimigos próximos por ${1 + r * 0.6}s. Não afeta chefes. Energia 30.` },
  s_detetive: { cat: 'ESPECIAL', name: 'Faro de Detetive', icon: '🔍', type: 'passive', max: 1, lvl: 2, desc: () => '+30% XP de pistas e exploração. Colecionáveis brilham mais longe.' },
  // ---------------- ULTIMATE ----------------
  u_porela: { cat: 'ULTIMATE', name: 'Por Ela', icon: '❤', type: 'ultimate', max: 1, lvl: 5, desc: () => 'Rajada imparável de 8 golpes seguida de um finalizador devastador. Invulnerável durante a ação.' },
  u_tempestade: { cat: 'ULTIMATE', name: 'Tempestade', icon: '⚡', type: 'ultimate', max: 1, lvl: 15, req: 'u_porela', desc: () => 'Onda de choque massiva que atordoa e lança todos os inimigos próximos.' },
  u_juramento: { cat: 'ULTIMATE', name: 'Juramento', icon: '💍', type: 'ultimate', max: 1, lvl: 22, req: 'u_tempestade', desc: () => '10s de poder total: +50% dano, roubo de vida, contra-ataques automáticos.' },
};
export const SKILL_ORDER = Object.keys(SKILLS);

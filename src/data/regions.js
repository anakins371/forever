// REGIONS — maps (built procedurally with M), anchors (NPCs, clues, encounters, exits, bosses), atmosphere.
import { M } from './mapbuilder.js';
import { game, flag, chapter } from '../core/game.js';

const boss = (id) => !!game.data?.bosses[id];
const q = (id) => game.data?.quests[id]?.state;
const enc = (id, list, lvl, extra = {}) => ({ enc: id, list, lvl, ...extra });
const exit = (to, spawn, cond, locked) => ({ exit: to, to: spawn, cond, locked });
const col = (id) => ({ col: id });

// ---------------------------------------------------------------- MIRANTE
function mirante(wedding = false) {
  const m = new M(40, 24, ',');
  m.rect(0, 0, 40, 2, '~').hline(1, 2, 38, 'x').vline(0, 2, 17, '#').vline(39, 2, 17, '#');
  m.rect(13, 4, 15, 10, ':').rect(11, 5, 19, 8, ':').rect(15, 3, 11, 1, ':');
  m.rect(18, 13, 5, 6, ':');
  m.hline(0, 18, 17, '#').hline(23, 18, 17, '#');
  m.rect(1, 19, 38, 4, '=').hline(0, 23, 40, '#').vline(0, 19, 4, '#').vline(39, 19, 4, '#');
  m.put(20, 8, 'g');
  m.puts([[2, 3, 't'], [37, 3, 't'], [1, 7, 't'], [38, 7, 't'], [2, 12, 't'], [37, 12, 't'], [1, 16, 't'], [38, 16, 't'], [8, 15, 't'], [31, 15, 't']]);
  m.puts([[7, 3, 'l'], [33, 3, 'l'], [5, 11, 'l'], [34, 11, 'l'], [16, 16, 'l'], [24, 16, 'l'], [6, 21, 'l'], [33, 21, 'l']]);
  m.puts([[3, 5, 'h'], [36, 5, 'h'], [5, 16, 'h'], [33, 16, 'h'], [3, 14, 'j'], [35, 14, 'j'], [12, 3, 'f'], [28, 3, 'f'], [6, 6, 'f'], [33, 6, 'f'], [3, 9, 'f'], [36, 9, 'f'], [8, 13, 'f'], [30, 13, 'f'], [12, 16, 'f'], [27, 16, 'f']]);
  if (!wedding) m.puts([[4, 20, 'v'], [31, 20, 'v'], [10, 21, 'v']]);
  m.puts([[19, 23, 'E'], [20, 23, 'E'], [21, 23, 'E'], [20, 21, 'S'], [19, 3, 'F'], [15, 6, '1'], [25, 6, '2'], [20, 12, '3'], [11, 9, '4'], [20, 9, 'G'], [20, 11, 'C'], [15, 21, 'P'], [13, 20, 'V'], [3, 6, 'B'], [20, 5, 'H'], [20, 16, 'K']]);
  if (wedding) {
    m.rect(19, 11, 3, 8, '_').rect(19, 19, 3, 3, '_');
    for (let r = 0; r < 3; r++) { m.puts([[14, 13 + r * 2, 'i'], [16, 13 + r * 2, 'i'], [23, 13 + r * 2, 'i'], [25, 13 + r * 2, 'i']]); }
    m.puts([[20, 6, 'a'], [11, 8, 'y'], [29, 8, 'y'], [14, 4, 'y'], [26, 4, 'y'], [10, 19, 'f'], [30, 19, 'f'], [18, 19, 'f'], [22, 19, 'f'], [17, 10, 'f'], [23, 10, 'f']]);
    m.puts([['1', 13, 14], ['2', 17, 14], ['3', 22, 14], ['4', 26, 14], ['5', 13, 16], ['6', 17, 16], ['7', 22, 16], ['8', 26, 16], ['9', 13, 18], ['0', 26, 18]].map(([c, x, y]) => [x, y, c]));
    m.puts([[20, 20, 'W'], [18, 7, 'O'], [22, 7, 'Q']]);
  }
  return m.rows();
}

// ---------------------------------------------------------------- CENTRO
function centro() {
  const m = new M(48, 32, '#');
  m.rect(21, 0, 6, 5, ':').rect(22, 0, 4, 5, '=');
  m.rect(0, 4, 48, 5, ':').rect(0, 5, 48, 3, '=');
  m.rect(11, 9, 26, 8, ':').rect(12, 9, 24, 8, ',').rect(12, 12, 24, 2, ':').rect(22, 9, 4, 8, ':').rect(23, 12, 2, 2, '~');
  m.rect(0, 17, 48, 4, ':').rect(0, 18, 48, 2, '=');
  m.rect(2, 21, 8, 9, '.'); // alley
  m.rect(12, 21, 9, 7, '_'); // lanchonete
  m.rect(21, 21, 6, 11, ':').rect(22, 21, 4, 11, '=');
  m.rect(28, 21, 8, 7, '.'); // jorge
  m.rect(38, 21, 8, 8, '.'); // conveniência
  // props
  m.puts([[2, 4, 'l'], [10, 4, 'l'], [18, 4, 'l'], [30, 4, 'l'], [38, 4, 'l'], [46, 4, 'l'], [5, 4, 'n'], [14, 4, 'n'], [34, 4, 'n'], [42, 4, 'n'], [27, 4, 'u']]);
  m.puts([[6, 6, 'v'], [40, 7, 'v'], [15, 19, 'v'], [36, 18, 'v']]);
  m.puts([[13, 9, 't'], [34, 9, 't'], [13, 16, 't'], [34, 16, 't'], [16, 10, 'h'], [31, 10, 'h'], [16, 15, 'h'], [31, 15, 'h'], [18, 9, 'f'], [29, 9, 'f'], [18, 16, 'f'], [29, 16, 'f'], [12, 12, 'l'], [35, 12, 'l'], [22, 9, 'l'], [25, 16, 'l']]);
  m.puts([[4, 17, 'l'], [20, 17, 'l'], [28, 17, 'l'], [44, 17, 'l'], [9, 17, 'n'], [33, 17, 'n'], [12, 20, 'u']]);
  m.puts([[3, 22, '&'], [8, 23, 'b'], [8, 24, 'c'], [2, 28, 'c'], [3, 28, 'c'], [9, 28, 'u'], [6, 21, '!']]);
  m.puts([[14, 22, 'd'], [13, 25, 'h'], [18, 25, 'h'], [20, 22, 'n'], [16, 27, 'f'], [12, 21, '*'], [20, 26, '*']]);
  m.puts([[29, 21, 'm'], [31, 21, 'm'], [33, 21, 'm'], [31, 24, 'd'], [35, 26, 'c'], [28, 27, 'b'], [32, 21, '*']]);
  m.puts([[39, 21, 'm'], [41, 21, 'm'], [44, 22, 'd'], [39, 25, 'm'], [45, 27, 'u'], [42, 21, 'n'], [40, 24, '*']]);
  m.puts([[23, 0, 'N'], [24, 0, 'N'], [47, 5, 'E'], [47, 6, 'E'], [47, 7, 'E'], [0, 18, 'W'], [0, 19, 'W'], [23, 31, 'I'], [24, 31, 'I']]);
  m.puts([[23, 3, '1'], [45, 6, '2'], [23, 29, '3'], [2, 19, '4'], [23, 10, 'S']]);
  m.puts([[17, 13, 'R'], [16, 23, 'L'], [31, 23, 'J'], [5, 25, 'Z'], [42, 18, 'B'], [33, 13, 'A'], [41, 23, 'Q'], [5, 22, 'X'], [19, 26, 'M'], [44, 28, 'Y'], [3, 27, 'K'], [6, 26, 'T'], [28, 10, 'C'], [9, 8, 'D']]);
  return m.rows();
}

// ---------------------------------------------------------------- VILA AURORA
function vila() {
  const m = new M(50, 32, ',');
  m.rect(0, 13, 36, 4, ':').rect(0, 14, 36, 2, '='); // Rua principal
  m.rect(16, 0, 4, 32, ':').rect(17, 0, 2, 32, '='); // rua vertical
  m.rect(19, 24, 31, 3, ':').rect(19, 25, 31, 1, '='); // Rua 7 (leste)
  // houses
  for (const [x, y, w, h] of [[2, 2, 5, 4], [9, 2, 5, 4], [2, 8, 5, 3], [9, 8, 5, 3], [22, 2, 6, 4], [30, 2, 5, 4], [22, 8, 5, 3], [29, 8, 5, 3], [2, 19, 6, 4], [10, 19, 4, 4], [2, 27, 5, 3], [9, 27, 5, 3], [22, 18, 5, 4], [29, 18, 5, 4], [22, 28, 6, 3], [31, 28, 5, 3]]) m.rect(x, y, w, h, '#');
  // galpão dos chacais (boss arena)
  m.rect(36, 2, 14, 21, '#').rect(37, 3, 12, 16, '.').rect(41, 19, 4, 4, '.').rect(40, 22, 6, 2, ':');
  m.frame(0, 0, 50, 32, '#'); m.put(0, 14, ':').put(0, 15, ':');
  m.puts([[38, 4, 'c'], [39, 4, 'c'], [47, 4, 'b'], [47, 5, 'b'], [38, 16, 'c'], [47, 17, 'c'], [43, 4, '&'], [39, 11, 'b'], [46, 11, '&']]);
  m.puts([[8, 13, 'l'], [24, 13, 'l'], [16, 6, 'l'], [16, 22, 'l'], [26, 24, 'l'], [38, 24, 'l'], [47, 24, 'l'], [5, 16, 'l']]);
  m.puts([[4, 7, 'f'], [11, 7, 'f'], [24, 7, 'f'], [31, 7, 'f'], [4, 18, 'j'], [11, 18, 'j'], [24, 17, 'j'], [31, 17, 'j'], [6, 24, 't'], [13, 24, 't'], [3, 12, 't'], [28, 12, 't'], [34, 12, 't'], [29, 22, 'h'], [6, 26, 'f']]);
  m.puts([[10, 14, 'v'], [26, 25, 'v'], [44, 26, 'v'], [20, 20, 'u'], [33, 26, 'u']]);
  m.puts([[0, 14, 'W'], [0, 15, 'W'], [1, 15, '1'], [21, 15, 'M'], [6, 1, 'Y'], [27, 1, 'K'], [42, 9, 'X'], [42, 21, 'G'], [9, 25, 'L'], [24, 15, 'N'], [12, 12, 'O']]);
  m.puts([[12, 15, 'A'], [17, 9, 'B'], [30, 15, 'C'], [17, 21, 'D'], [33, 25, 'H'], [9, 25, 'L']]);
  return m.rows();
}

// ---------------------------------------------------------------- ZONA INDUSTRIAL
function industrial() {
  const m = new M(54, 36, '.');
  m.frame(0, 0, 54, 36, '#');
  m.rect(24, 0, 6, 36, '=').rect(1, 16, 52, 4, '=');
  m.rect(2, 2, 14, 10, '#').rect(3, 4, 12, 6, '.').rect(8, 10, 3, 2, '.'); // escritório
  m.rect(36, 2, 15, 9, '#').rect(37, 4, 13, 5, '.').rect(42, 9, 3, 2, '.'); // cofre do capataz
  m.rect(3, 23, 16, 10, '%').rect(4, 24, 14, 8, '.').rect(10, 22, 3, 2, '.'); // depósito
  m.rect(36, 22, 15, 12, '.'); // telhado/arena
  m.puts([[4, 4, 'm'], [6, 4, 'm'], [8, 6, 'd'], [13, 5, 'c'], [13, 8, 'b'], [4, 8, 'z'], [9, 4, '*']]);
  m.puts([[38, 4, 'm'], [48, 4, 'c'], [48, 7, 'c'], [44, 5, 'd'], [40, 7, 'b'], [43, 4, '*']]);
  m.puts([[5, 25, 'c'], [6, 25, 'c'], [5, 26, 'c'], [16, 25, 'b'], [16, 26, 'b'], [5, 30, 'c'], [15, 30, 'c'], [10, 28, '&']]);
  m.puts([[20, 4, 'o'], [32, 4, 'o'], [20, 10, 'o'], [32, 12, 'p'], [6, 14, 'p'], [12, 14, 'b'], [18, 22, 'o'], [32, 22, 'o'], [32, 28, 'o'], [22, 31, 'p'], [33, 33, 'c'], [34, 33, 'c']]);
  m.puts([[37, 23, 'c'], [49, 23, 'c'], [37, 32, 'b'], [49, 32, 'b'], [43, 22, '&'], [37, 27, 'l'], [49, 27, 'l']]);
  m.puts([[23, 6, 'l'], [30, 6, 'l'], [23, 14, 'l'], [30, 21, 'l'], [23, 28, 'l'], [10, 15, '&'], [40, 15, '&'], [47, 20, 'l'], [3, 20, 'l']]);
  m.puts([[26, 0, 'N'], [27, 0, 'N'], [26, 2, '1'], [53, 17, 'E'], [53, 18, 'E'], [51, 18, '2']]);
  m.puts([[9, 7, 'O'], [28, 25, 'F'], [44, 6, 'R'], [43, 28, 'X'], [43, 34, 'H'], [11, 30, 'W'], [6, 31, 'M'], [50, 3, 'Y'], [35, 31, 'K']]);
  m.puts([[14, 28, 'T'], [35, 8, 'T'], [3, 18, 'T']]);
  m.puts([[18, 8, 'A'], [12, 19, 'B'], [34, 15, 'C'], [26, 30, 'D'], [43, 13, 'G'], [8, 27, 'J']]);
  return m.rows();
}

// ---------------------------------------------------------------- PORTO
function porto() {
  const m = new M(54, 36, '.');
  m.frame(0, 0, 54, 36, '#');
  m.rect(1, 30, 52, 5, '~').rect(46, 1, 7, 29, '~');
  m.rect(4, 26, 40, 4, '=').rect(8, 30, 4, 4, '=').rect(26, 30, 4, 4, '=').rect(40, 6, 6, 24, '=').rect(46, 10, 4, 3, '='); // docks
  m.rect(13, 3, 7, 6, '#').rect(14, 5, 5, 3, '.').rect(15, 8, 2, 1, '.'); // guarita
  m.rect(26, 3, 10, 7, '#').rect(27, 5, 8, 4, '.').rect(30, 9, 2, 1, '.'); // escritório doca 9
  m.puts([[6, 6, 'o'], [6, 12, 'o'], [6, 18, 'o'], [20, 13, 'o'], [26, 13, 'o'], [20, 19, 'o'], [32, 17, 'o'], [32, 22, 'o'], [36, 13, 'o']]);
  m.puts([[15, 5, 'd'], [17, 6, '*'], [28, 5, 'm'], [33, 5, 'd'], [34, 7, 'c'], [30, 6, '*']]);
  m.puts([[3, 9, 'l'], [12, 11, 'l'], [24, 11, 'l'], [38, 11, 'l'], [12, 24, 'l'], [24, 24, 'l'], [38, 24, 'l'], [44, 8, 'l'], [44, 20, 'l'], [10, 32, 'l'], [28, 32, 'l']]);
  m.puts([[16, 20, 'c'], [17, 20, 'c'], [28, 20, 'b'], [29, 20, 'b'], [14, 16, '&'], [36, 20, '&'], [4, 23, 'b'], [5, 23, 'c'], [41, 27, 'p'], [5, 27, 'b'], [30, 28, 'c']]);
  m.puts([[0, 9, 'W'], [0, 10, 'W'], [0, 11, 'W'], [2, 10, '1'], [5, 12, 'Q'], [16, 6, 'R'], [30, 6, 'O'], [34, 15, 'H'], [42, 24, 'X'], [42, 32, 'G'], [11, 32, 'M'], [48, 11, 'Y'], [9, 3, 'K'], [22, 23, 'L'], [36, 8, 'Z'], [22, 16, 'P']]);
  m.puts([[12, 15, 'A'], [26, 9, 'B'], [18, 23, 'C'], [34, 26, 'D'], [42, 15, 'E'], [8, 22, 'F']]);
  return m.rows();
}

// ---------------------------------------------------------------- DISTRITO ABANDONADO
function distrito() {
  const m = new M(54, 38, ',');
  m.frame(0, 0, 54, 38, '#');
  m.rect(30, 16, 24, 4, '=').rect(24, 2, 4, 34, '=').rect(1, 18, 24, 2, ':');
  // casa de heitor
  m.rect(2, 2, 18, 13, '#').rect(3, 4, 16, 9, '.').rect(3, 4, 6, 4, '_').rect(10, 8, 1, 5, '#').rect(10, 10, 1, 1, '.').rect(9, 13, 3, 2, '.');
  // ruins
  for (const [x, y, w, h] of [[30, 3, 6, 5], [40, 3, 8, 4], [31, 22, 5, 4], [4, 22, 7, 5], [14, 24, 6, 4], [4, 31, 6, 4]]) m.rect(x, y, w, h, '#');
  m.rect(38, 24, 15, 13, '.').rect(37, 21, 3, 4, '.'); // torre do corvo (arena)
  m.puts([[4, 5, 'z'], [14, 5, 'm'], [16, 5, 'm'], [13, 9, 'd'], [5, 10, 'f'], [17, 11, 'c'], [6, 5, '*'], [15, 9, '*']]);
  m.scatter(28, 8, 22, 8, 'r', 9, 11, ',.').scatter(2, 20, 20, 16, 'r', 8, 12, ',.').scatter(28, 20, 8, 15, 't', 4, 13, ',').scatter(2, 19, 20, 17, 't', 5, 14, ',');
  m.puts([[23, 6, 'l'], [28, 14, 'l'], [23, 22, 'l'], [36, 15, 'l'], [46, 15, 'l'], [28, 30, 'l'], [13, 17, '&'], [33, 12, '&'], [48, 10, '&'], [40, 26, '&'], [50, 34, '&'], [39, 30, '+'], [47, 29, '+']]);
  m.puts([[53, 17, 'E'], [53, 18, 'E'], [51, 18, '1'], [25, 37, 'S'], [26, 37, 'S'], [25, 35, '2']]);
  m.puts([[16, 9, 'D'], [7, 9, 'C'], [5, 6, 'M'], [8, 6, 'N'], [14, 11, 'U'], [32, 19, 'R'], [36, 27, 'L'], [45, 30, 'X'], [45, 35, 'G'], [8, 29, 'Z'], [21, 4, 'Z'], [44, 5, 'Y'], [2, 36, 'K'], [17, 30, 'V']]);
  m.puts([[30, 10, 'A'], [12, 21, 'B'], [44, 12, 'H'], [20, 33, 'J'], [33, 32, 'F']]);
  return m.rows();
}

// ---------------------------------------------------------------- SUBTERRÂNEO (Linha Zero)
function subterraneo() {
  const m = new M(58, 32, '#');
  m.rect(3, 0, 4, 10, '.').rect(2, 8, 40, 6, '.').rect(2, 9, 40, 2, '=');
  m.rect(36, 8, 6, 20, '.').rect(37, 8, 2, 20, '=');
  m.rect(6, 22, 32, 6, '.').rect(6, 24, 32, 2, '=');
  m.rect(10, 14, 4, 8, '.');
  m.rect(31, 1, 9, 5, '.').put(30, 4, '.').put(30, 5, '^'); // cofre secreto
  m.rect(42, 6, 14, 24, ':').rect(43, 7, 12, 22, '.'); // plataforma
  m.rect(42, 18, 1, 4, '.');
  m.puts([[4, 2, 'l'], [12, 8, 'l'], [24, 8, 'l'], [36, 13, 'l'], [12, 27, 'l'], [26, 27, 'l'], [44, 7, 'l'], [54, 7, 'l'], [44, 28, 'l'], [54, 28, 'l'], [49, 7, '*']]);
  m.puts([[8, 12, 'b'], [20, 12, 'c'], [30, 8, 'b'], [40, 20, '&'], [8, 26, '&'], [20, 22, 'c'], [21, 22, 'c'], [32, 26, 'b'], [32, 2, 'c'], [38, 2, 'm'], [11, 16, 'r'], [12, 19, 'r']]);
  m.puts([[46, 10, 'm'], [52, 10, 'm'], [48, 14, 'h'], [52, 18, 'h'], [44, 24, '+'], [53, 24, '+']]);
  m.puts([[4, 0, 'N'], [5, 0, 'N'], [4, 2, '1'], [55, 28, 'U'], [56, 28, 'U'], [54, 27, '2']]);
  m.puts([[49, 9, 'H'], [46, 12, 'B'], [43, 15, 'P'], [49, 22, 'X'], [36, 3, 'V'], [34, 3, 'Y'], [11, 20, 'L'], [3, 23, 'K']]);
  m.puts([[18, 10, 'A'], [32, 11, 'C'], [37, 20, 'D'], [22, 25, 'G'], [9, 25, 'J']]);
  return m.rows();
}

// ---------------------------------------------------------------- MANSÃO VALEN
function mansao() {
  const m = new M(50, 38, ',');
  m.frame(0, 0, 50, 38, '#');
  m.rect(22, 20, 6, 17, ':'); // caminho do jardim
  m.rect(4, 19, 42, 1, '#').rect(22, 19, 6, 1, ':'); // muro do jardim
  m.rect(4, 2, 42, 17, '#').rect(5, 3, 40, 15, '.'); // casa
  m.rect(13, 3, 24, 9, '_'); // salão
  m.rect(5, 12, 40, 1, '#').rect(22, 12, 6, 1, '.'); // parede do salão
  m.rect(5, 13, 40, 5, '.').rect(13, 13, 24, 5, '_');
  m.rect(11, 3, 1, 9, '#').rect(38, 3, 1, 9, '#').put(11, 9, '.').put(38, 9, '.');
  m.rect(2, 19, 2, 8, '.').put(4, 19, '.'); // portão lateral (rafa)
  m.puts([[16, 4, '*'], [25, 4, '*'], [34, 4, '*'], [16, 9, '*'], [34, 9, '*'], [7, 4, 'm'], [9, 4, 'm'], [40, 4, 'm'], [42, 4, 'm'], [7, 8, 'z'], [42, 8, 'z'], [6, 15, 'h'], [43, 15, 'h'], [20, 14, '*'], [30, 14, '*'], [14, 16, 'j'], [36, 16, 'j']]);
  m.scatter(2, 21, 18, 15, 't', 7, 21, ',').scatter(30, 21, 18, 15, 't', 7, 22, ',').scatter(2, 21, 46, 15, 'f', 10, 23, ',').scatter(2, 21, 46, 15, 'j', 8, 24, ',');
  m.puts([[21, 22, 'l'], [28, 22, 'l'], [21, 29, 'l'], [28, 29, 'l'], [21, 35, 'l'], [28, 35, 'l']]);
  m.puts([[25, 36, '1'], [25, 7, 'X'], [25, 13, 'P'], [8, 10, 'O'], [3, 22, 'R'], [41, 6, 'L'], [44, 10, 'M'], [7, 16, 'K']]);
  m.puts([[25, 26, 'A'], [12, 15, 'B'], [38, 15, 'C'], [25, 16, 'D'], [8, 6, 'G']]);
  return m.rows();
}

const atm = (dark, tint, rain = 0, fog = 0, extra = {}) => ({ dark, tint, rain, fog, ...extra });

export const REGIONS = {
  mirante: { name: 'Mirante das Estrelas', sub: 'Onde tudo começou', theme: 'mirante', map: mirante(), level: 1, power: 70, music: () => (chapter() >= 8 ? 'romance' : flag('sequestro') ? 'sad' : flag('som') ? 'romance' : 'silence'), mapPos: [0.16, 0.16],
    atmosphere: () => (chapter() >= 8 ? atm(0.32, '#2a0f1e', 0, 0.3) : flag('sequestro') ? atm(0.72, '#060812', 0.9, 0.5) : atm(0.55, '#120a24', 0, 0.2)),
    anchors: {
      E: exit('centro', '1', () => chapter() >= 2 && (chapter() < 8 || flag('epilogo')), chapter() >= 8 ? 'Hoje não. Hoje é só nosso.' : 'Ainda não. Preciso terminar aqui.'),
      F: { npc: 'fe1', cond: () => chapter() === 1 && !flag('pedido1'), removeWhenFalse: false },
      1: { obj: 'vela1', label: 'ACENDER VELAS', cond: () => chapter() === 1 && !flag('vela1'), removeWhenFalse: false },
      2: { obj: 'vela2', label: 'ACENDER VELAS', cond: () => chapter() === 1 && !flag('vela2'), removeWhenFalse: false },
      3: { obj: 'vela3', label: 'ACENDER VELAS', cond: () => chapter() === 1 && !flag('vela3'), removeWhenFalse: false },
      4: { obj: 'som', label: 'LIGAR SOM', cond: () => chapter() === 1 && !flag('som') },
      G: () => (chapter() >= 8 ? { obj: 'pedidoFinal', label: 'FAZER O PEDIDO', cond: () => flag('passeio8') && !flag('pedidoFinal'), icon: 'none' } : { obj: 'pedido1', label: 'FAZER O PEDIDO', cond: () => chapter() === 1 && flag('talkFe1') && !flag('pedido1'), icon: 'none' }),
      C: { clue: 'cartao_simbolo', cond: () => flag('sequestro') },
      P: { clue: 'presilha_fe', cond: () => flag('sequestro') },
      B: col('mem_banco'),
      H: { deco: 'k', cond: () => flag('vela1') && flag('vela2') && flag('vela3') && chapter() < 8 && !flag('sequestro') },
      K: { trigger: 'ch8passeio', r: 40, cond: () => chapter() === 8 && !flag('passeio8') },
    } },
  casamento: { name: 'Mirante das Estrelas', sub: 'O Casamento', theme: 'casamento', map: mirante(true), level: 1, power: 0, music: () => 'wedding', mapPos: [0.16, 0.16], hidden: true,
    atmosphere: () => atm(0.18, '#3a1424', 0, 0, { playerLight: 30 }), anchors: {} },
  centro: { name: 'Centro', sub: 'O coração da cidade', theme: 'centro', map: centro(), level: 3, power: 110, music: () => 'explore', mapPos: [0.38, 0.34], roadLines: true,
    atmosphere: () => atm(0.62, '#0a0a1c', chapter() <= 3 ? 0.8 : 0.4, 0.3),
    anchors: {
      N: exit('mirante', 'S', () => chapter() >= 2, ''),
      E: exit('vila', '1', () => flag('vilaUnlocked'), 'Preciso descobrir para onde a van foi. (Conecte as pistas no painel de INVESTIGAÇÃO)'),
      W: exit('distrito', '1', () => flag('distritoUnlocked'), 'O Distrito Abandonado... não tenho motivo para ir lá. Ainda.'),
      I: exit('industrial', '1', () => flag('industrialUnlocked'), 'A Zona Industrial fica para lá. Preciso de um motivo — e de uma chave.'),
      R: { npc: 'rafa', cond: () => chapter() >= 2 && chapter() <= 4 },
      L: { npc: 'lucia' }, J: { npc: 'jorge' }, Z: { npc: 'ze' }, B: { npc: 'bia' },
      A: { npc: 'marta', cond: () => flag('martaConheceu') && chapter() >= 3 && chapter() !== 4 },
      C: { npc: 'civ_centro1' }, D: { npc: 'civ_centro2' },
      X: { clue: 'pichacao_centro', cond: () => chapter() >= 2 },
      Q: { clue: 'placa_47', cond: () => chapter() >= 2 },
      M: col('mem_lanchonete'), Y: col('sim1'),
      K: { chest: 'cen_bau', tier: 'chest', money: 40 },
      T: enc('cen_beco', ['capanga', 'capanga'], 2, { cond: () => chapter() >= 2, respawn: true }),
    } },
  vila: { name: 'Vila Aurora', sub: 'Território dos Chacais', theme: 'vila', map: vila(), level: 4, power: 150, music: () => 'explore', mapPos: [0.62, 0.2],
    atmosphere: () => atm(0.66, '#0a0c1a', 0.6, 0.4),
    anchors: {
      W: exit('centro', '2'),
      A: enc('vila_a', ['capanga', 'capanga'], 3, { respawn: true }), B: enc('vila_b', ['batedor', 'capanga'], 3, { respawn: true }), C: enc('vila_c', ['batedor', 'capanga', 'capanga'], 4, { respawn: true }),
      D: enc('vila_d', ['capanga', 'capanga', 'batedor'], 4, { respawn: true }), H: enc('vila_h', ['batedor', 'batedor', 'capanga'], 5, { respawn: true }),
      X: { boss: 'brutus' },
      L: { npc: 'leo', cond: () => game.data.quests.side_leo && !flag('leoAchado') || (flag('leoAchado') && !game.data.cleared.leo_enc) },
      G: enc('leo_enc', ['capanga', 'batedor', 'capanga', 'capanga'], 6, { cond: () => flag('leoAchado') && !game.data.cleared.leo_enc, near: 'L', aggro: true }),
      M: col('mem_chuva'), Y: col('sim2'), K: { chest: 'vila_bau', tier: 'chest', money: 60 },
      N: { npc: 'civ_vila1' }, O: { npc: 'civ_vila2' },
    } },
  industrial: { name: 'Zona Industrial', sub: 'Galpões, contêineres e silêncio', theme: 'industrial', map: industrial(), level: 8, power: 260, music: () => 'investigate', mapPos: [0.42, 0.62],
    atmosphere: () => atm(0.7, '#0c0a08', 0.3, 0.6),
    anchors: {
      N: exit('centro', '3'), E: exit('porto', '1', () => flag('portoUnlocked'), 'O Porto... preciso de um motivo e de acesso. (Investigue e conecte as pistas)'),
      O: { clue: 'manifesto_carga' }, F: { clue: 'foto_fe_galpao' }, R: { clue: 'recibo_fundacao' },
      X: { boss: 'navalha' },
      W: { chest: 'ind_relogio', tier: 'chest', item: 'relogio_jorge', cond: () => game.data.quests.side_jorge?.state === 'active' },
      T: { pickup: 'latas_spray', cond: () => game.data.quests.side_bia?.state === 'active' },
      M: col('mem_fabrica'), Y: col('sim3'), K: { chest: 'ind_bau', tier: 'chest', money: 120 },
      A: enc('ind_a', ['capanga', 'capanga', 'atirador'], 7, { respawn: true }), B: enc('ind_b', ['escudeiro', 'capanga'], 7, { respawn: true }), C: enc('ind_c', ['batedor', 'batedor', 'atirador'], 8, { respawn: true }),
      D: enc('ind_d', ['brutamontes', 'capanga'], 9, { respawn: true }), G: enc('ind_g', ['escudeiro', 'atirador', 'capanga'], 9, { respawn: true }), J: enc('ind_j', ['capanga', 'batedor', 'atirador'], 8, { respawn: true }),
      H: { npc: 'civ_ind' },
    } },
  porto: { name: 'Porto', sub: 'Doca 9', theme: 'porto', map: porto(), level: 13, power: 390, music: () => 'investigate', mapPos: [0.72, 0.7],
    atmosphere: () => atm(0.68, '#06101c', 0.5, 0.7),
    anchors: {
      W: exit('industrial', '2'),
      Q: { npc: 'marta', cond: () => chapter() === 4 },
      R: { clue: 'radio_porto' }, O: { clue: 'registro_doca9' }, H: { clue: 'foto_heitor' },
      X: { boss: 'ferro' },
      Z: { pickup: 'arquivo_policial', id: 'arq1', cond: () => game.data.quests.side_marta?.state === 'active' },
      M: col('mem_mar'), Y: col('sim4'), L: col('carta1'), K: { chest: 'por_bau', tier: 'chest', money: 200 },
      A: enc('por_a', ['capanga', 'atirador', 'escudeiro'], 11, { respawn: true }), B: enc('por_b', ['batedor', 'medico', 'capanga'], 12, { respawn: true }), C: enc('por_c', ['escudeiro', 'escudeiro', 'atirador'], 12, { respawn: true }),
      D: enc('por_d', ['brutamontes', 'medico', 'capanga'], 13, { respawn: true }), E: enc('por_e', ['executor', 'capanga'], 14, { respawn: true }), F: enc('por_f', ['atirador', 'atirador', 'batedor'], 12, { respawn: true }),
      P: { npc: 'civ_porto' },
    } },
  distrito: { name: 'Distrito Abandonado', sub: 'O que restou do passado', theme: 'distrito', map: distrito(), level: 17, power: 510, music: () => 'investigate', mapPos: [0.14, 0.56],
    atmosphere: () => atm(0.74, '#0a0610', 0.2, 0.9),
    anchors: {
      E: exit('centro', '4'), S: exit('subterraneo', '1', () => flag('subUnlocked'), 'Uma escada para o metrô desativado. Trancada com um leitor magnético.'),
      C: { clue: 'carta_heitor' }, D: { clue: 'diario_heitor' }, M: col('mem_quarto'), N: col('mem_estrela'), U: col('carta2'), V: col('carta3'),
      R: { trigger: 'rafa5', r: 50, cond: () => chapter() === 5 && !flag('rafaConfronto') },
      L: { npc: 'leo5', cond: () => flag('leoSaved') && chapter() >= 5 },
      X: { boss: 'corvo' },
      Z: { pickup: 'arquivo_policial', cond: () => game.data.quests.side_marta?.state === 'active' },
      Y: col('sim5'), K: { chest: 'dis_bau', tier: 'chest', money: 300 },
      A: enc('dis_a', ['atirador', 'sombra', 'capanga'], 16, { respawn: true }), B: enc('dis_b', ['escudeiro', 'medico', 'batedor'], 16, { respawn: true }), H: enc('dis_h', ['sombra', 'sombra', 'atirador'], 17, { respawn: true }),
      J: enc('dis_j', ['executor', 'medico'], 18, { respawn: true }), F: enc('dis_f', ['brutamontes', 'atirador', 'escudeiro'], 18, { respawn: true }),
    } },
  subterraneo: { name: 'Linha Zero', sub: 'Estação desativada', theme: 'subterraneo', map: subterraneo(), level: 21, power: 630, music: () => 'investigate', mapPos: [0.28, 0.84],
    atmosphere: () => atm(0.82, '#04060c', 0, 0.6, { playerLight: 56 }),
    anchors: {
      N: exit('distrito', '2'), U: exit('mansao', '1', () => !!game.data.bosses.cinza, 'A escada para a superfície está bloqueada pelo Comandante.'),
      H: { obj: 'cofre', label: 'ABRIR COFRE', cond: () => !game.data.clues.livro_razao }, B: { clue: 'bilhete_fe' },
      P: { trigger: 'plataforma', r: 46, cond: () => !flag('plataforma') },
      X: { boss: 'cinza' },
      V: { chest: 'cofre_secreto', tier: 'boss', money: 600, cond: () => flag('paredeQuebrada'), secret: true }, Y: col('sim6'), L: col('carta4'), K: { chest: 'sub_bau', tier: 'chest', money: 400 },
      A: enc('sub_a', ['executor', 'atirador', 'capanga'], 20, { respawn: true }), C: enc('sub_c', ['sombra', 'sombra', 'medico'], 21, { respawn: true }), D: enc('sub_d', ['escudeiro', 'escudeiro', 'atirador', 'medico'], 21, { respawn: true }),
      G: enc('sub_g', ['brutamontes', 'executor'], 22, { respawn: true }), J: enc('sub_j', ['batedor', 'batedor', 'sombra', 'atirador'], 20, { respawn: true }),
    } },
  mansao: { name: 'Mansão Valen', sub: 'A casa do Anfitrião', theme: 'mansao', map: mansao(), level: 25, power: 760, music: () => 'investigate', mapPos: [0.52, 0.9],
    atmosphere: () => atm(0.66, '#100408', 0.7, 0.3),
    anchors: {
      1: { spawn: true },
      R: { npc: 'rafa7', cond: () => flag('rafaForgiven') && !game.data.bosses.valen },
      O: { obj: 'msgFe', label: 'LER', cond: () => !flag('msgFe') },
      P: { trigger: 'salao', r: 26, cond: () => !flag('salaoPorta') },
      X: { boss: 'valen' },
      L: col('carta5'), M: col('mem_briga'), K: { chest: 'man_bau', tier: 'chest', money: 500 },
      A: enc('man_a', ['executor', 'medico', 'capanga'], 24, { cond: () => !flag('rafaAtalho') }), B: enc('man_b', ['sombra', 'sombra', 'atirador'], 25),
      C: enc('man_c', ['escudeiro', 'executor', 'medico'], 25), D: enc('man_d', ['executor', 'executor'], 26, { cond: () => !flag('leoSaved') }), G: enc('man_g', ['atirador', 'atirador', 'sombra'], 24),
    } },
};
export const REGION_ORDER = ['mirante', 'centro', 'vila', 'industrial', 'porto', 'distrito', 'subterraneo', 'mansao'];
export const REGION_LINKS = [['mirante', 'centro'], ['centro', 'vila'], ['centro', 'industrial'], ['industrial', 'porto'], ['centro', 'distrito'], ['distrito', 'subterraneo'], ['subterraneo', 'mansao']];

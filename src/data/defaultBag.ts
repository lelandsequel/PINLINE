import type { Club } from '../types/golf';

export const defaultBag: Club[] = [
  { id: 'driver', name: 'Driver', carryYards: 285, shape: 'fade', missBiasYards: 5 },
  { id: '3w', name: '3 Wood', carryYards: 262, shape: 'fade', missBiasYards: 4 },
  { id: '5w', name: '5 Wood', carryYards: 245, shape: 'straight', missBiasYards: 2 },
  { id: '2i', name: '2 Iron', carryYards: 232, shape: 'fade', missBiasYards: 3 },
  { id: '3i', name: '3 Iron', carryYards: 222, shape: 'fade', missBiasYards: 3 },
  { id: '4i', name: '4 Iron', carryYards: 210, shape: 'straight', missBiasYards: 2 },
  { id: '5i', name: '5 Iron', carryYards: 198, shape: 'straight', missBiasYards: 1 },
  { id: '6i', name: '6 Iron', carryYards: 186, shape: 'draw', missBiasYards: -2 },
  { id: '7i', name: '7 Iron', carryYards: 174, shape: 'draw', missBiasYards: -2 },
  { id: '8i', name: '8 Iron', carryYards: 162, shape: 'fade', missBiasYards: 4 },
  { id: '9i', name: '9 Iron', carryYards: 149, shape: 'fade', missBiasYards: 3 },
  { id: 'pw', name: 'Pitching Wedge', carryYards: 136, shape: 'straight', missBiasYards: 1 },
  { id: 'gw', name: 'Gap Wedge', carryYards: 121, shape: 'straight', missBiasYards: 0 },
  { id: 'sw', name: '54 Wedge', carryYards: 106, shape: 'straight', missBiasYards: -1 },
  { id: 'lw', name: '60 Wedge', carryYards: 92, shape: 'straight', missBiasYards: 0 },
];

import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Player, Position, TacticFormation } from '../game/types';

export interface PitchSlot {
  index: number;
  role: string;
  line: Position;
  x: number; // % from left
  y: number; // % from top (0 = rival goal, 100 = own goal)
}

export const FORMATION_SLOTS: Record<TacticFormation, PitchSlot[]> = {
  '4-4-2': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'LI', line: 'DEF', x: 16, y: 72 },
    { index: 2, role: 'DFC', line: 'DEF', x: 38, y: 74 },
    { index: 3, role: 'DFC', line: 'DEF', x: 62, y: 74 },
    { index: 4, role: 'LD', line: 'DEF', x: 84, y: 72 },
    { index: 5, role: 'MI', line: 'MED', x: 16, y: 47 },
    { index: 6, role: 'MC', line: 'MED', x: 39, y: 49 },
    { index: 7, role: 'MC', line: 'MED', x: 61, y: 49 },
    { index: 8, role: 'MD', line: 'MED', x: 84, y: 47 },
    { index: 9, role: 'DC', line: 'DEL', x: 36, y: 21 },
    { index: 10, role: 'DC', line: 'DEL', x: 64, y: 21 },
  ],
  '4-3-3': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'LI', line: 'DEF', x: 16, y: 72 },
    { index: 2, role: 'DFC', line: 'DEF', x: 38, y: 74 },
    { index: 3, role: 'DFC', line: 'DEF', x: 62, y: 74 },
    { index: 4, role: 'LD', line: 'DEF', x: 84, y: 72 },
    { index: 5, role: 'MC', line: 'MED', x: 28, y: 48 },
    { index: 6, role: 'MCD', line: 'MED', x: 50, y: 54 },
    { index: 7, role: 'MC', line: 'MED', x: 72, y: 48 },
    { index: 8, role: 'EI', line: 'DEL', x: 19, y: 24 },
    { index: 9, role: 'DC', line: 'DEL', x: 50, y: 18 },
    { index: 10, role: 'ED', line: 'DEL', x: 81, y: 24 },
  ],
  '4-2-3-1': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'LI', line: 'DEF', x: 16, y: 73 },
    { index: 2, role: 'DFC', line: 'DEF', x: 38, y: 75 },
    { index: 3, role: 'DFC', line: 'DEF', x: 62, y: 75 },
    { index: 4, role: 'LD', line: 'DEF', x: 84, y: 73 },
    { index: 5, role: 'MCD', line: 'MED', x: 36, y: 56 },
    { index: 6, role: 'MCD', line: 'MED', x: 64, y: 56 },
    { index: 7, role: 'EI', line: 'MED', x: 20, y: 36 },
    { index: 8, role: 'MCO', line: 'MED', x: 50, y: 35 },
    { index: 9, role: 'ED', line: 'MED', x: 80, y: 36 },
    { index: 10, role: 'DC', line: 'DEL', x: 50, y: 17 },
  ],
  '4-1-4-1': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'LI', line: 'DEF', x: 16, y: 73 },
    { index: 2, role: 'DFC', line: 'DEF', x: 38, y: 75 },
    { index: 3, role: 'DFC', line: 'DEF', x: 62, y: 75 },
    { index: 4, role: 'LD', line: 'DEF', x: 84, y: 73 },
    { index: 5, role: 'MCD', line: 'MED', x: 50, y: 58 },
    { index: 6, role: 'MI', line: 'MED', x: 16, y: 40 },
    { index: 7, role: 'MC', line: 'MED', x: 39, y: 42 },
    { index: 8, role: 'MC', line: 'MED', x: 61, y: 42 },
    { index: 9, role: 'MD', line: 'MED', x: 84, y: 40 },
    { index: 10, role: 'DC', line: 'DEL', x: 50, y: 18 },
  ],
  '4-4-2 Rombo': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'LI', line: 'DEF', x: 16, y: 72 },
    { index: 2, role: 'DFC', line: 'DEF', x: 38, y: 74 },
    { index: 3, role: 'DFC', line: 'DEF', x: 62, y: 74 },
    { index: 4, role: 'LD', line: 'DEF', x: 84, y: 72 },
    { index: 5, role: 'MCD', line: 'MED', x: 50, y: 57 },
    { index: 6, role: 'MI', line: 'MED', x: 26, y: 44 },
    { index: 7, role: 'MD', line: 'MED', x: 74, y: 44 },
    { index: 8, role: 'MCO', line: 'MED', x: 50, y: 32 },
    { index: 9, role: 'DC', line: 'DEL', x: 36, y: 17 },
    { index: 10, role: 'DC', line: 'DEL', x: 64, y: 17 },
  ],
  '3-5-2': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'DFC', line: 'DEF', x: 28, y: 74 },
    { index: 2, role: 'DFC', line: 'DEF', x: 50, y: 76 },
    { index: 3, role: 'DFC', line: 'DEF', x: 72, y: 74 },
    { index: 4, role: 'CAI', line: 'MED', x: 13, y: 49 },
    { index: 5, role: 'MC', line: 'MED', x: 33, y: 50 },
    { index: 6, role: 'MCD', line: 'MED', x: 50, y: 56 },
    { index: 7, role: 'MC', line: 'MED', x: 67, y: 50 },
    { index: 8, role: 'CAD', line: 'MED', x: 87, y: 49 },
    { index: 9, role: 'DC', line: 'DEL', x: 36, y: 20 },
    { index: 10, role: 'DC', line: 'DEL', x: 64, y: 20 },
  ],
  '3-4-3': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'DFC', line: 'DEF', x: 27, y: 74 },
    { index: 2, role: 'DFC', line: 'DEF', x: 50, y: 76 },
    { index: 3, role: 'DFC', line: 'DEF', x: 73, y: 74 },
    { index: 4, role: 'MI', line: 'MED', x: 16, y: 49 },
    { index: 5, role: 'MC', line: 'MED', x: 39, y: 51 },
    { index: 6, role: 'MC', line: 'MED', x: 61, y: 51 },
    { index: 7, role: 'MD', line: 'MED', x: 84, y: 49 },
    { index: 8, role: 'EI', line: 'DEL', x: 20, y: 23 },
    { index: 9, role: 'DC', line: 'DEL', x: 50, y: 18 },
    { index: 10, role: 'ED', line: 'DEL', x: 80, y: 23 },
  ],
  '5-3-2': [
    { index: 0, role: 'POR', line: 'POR', x: 50, y: 90 },
    { index: 1, role: 'CAI', line: 'DEF', x: 12, y: 67 },
    { index: 2, role: 'DFC', line: 'DEF', x: 31, y: 75 },
    { index: 3, role: 'DFC', line: 'DEF', x: 50, y: 77 },
    { index: 4, role: 'DFC', line: 'DEF', x: 69, y: 75 },
    { index: 5, role: 'CAD', line: 'DEF', x: 88, y: 67 },
    { index: 6, role: 'MC', line: 'MED', x: 29, y: 47 },
    { index: 7, role: 'MCD', line: 'MED', x: 50, y: 51 },
    { index: 8, role: 'MC', line: 'MED', x: 71, y: 47 },
    { index: 9, role: 'DC', line: 'DEL', x: 36, y: 21 },
    { index: 10, role: 'DC', line: 'DEL', x: 64, y: 21 },
  ],
};

export function assignStartersToSlots(
  starters: Player[],
  formation: TacticFormation
): Array<{ slot: PitchSlot; player: Player | null }> {
  const slots = FORMATION_SLOTS[formation] || FORMATION_SLOTS['4-4-2'];
  const assigned: Array<Player | null> = new Array(slots.length).fill(null);
  const usedIds = new Set<string>();

  // 1) Respect explicit lineupSlot saved by user
  for (const p of starters) {
    if (
      typeof p.lineupSlot === 'number' &&
      p.lineupSlot >= 0 &&
      p.lineupSlot < slots.length &&
      assigned[p.lineupSlot] === null
    ) {
      assigned[p.lineupSlot] = p;
      usedIds.add(p.id);
    }
  }

  // 2) Fit remaining starters by exact natural position (highest overall first)
  const remaining = starters
    .filter((p) => !usedIds.has(p.id))
    .sort((a, b) => b.overall - a.overall);

  for (const p of remaining) {
    const idx = slots.findIndex((s, i) => assigned[i] === null && s.line === p.position);
    if (idx !== -1) {
      assigned[idx] = p;
      usedIds.add(p.id);
    }
  }

  // 3) Place any leftover starters into first empty slot
  for (const p of remaining) {
    if (usedIds.has(p.id)) continue;
    const idx = assigned.findIndex((a) => a === null);
    if (idx !== -1) {
      assigned[idx] = p;
      usedIds.add(p.id);
    }
  }

  return slots.map((slot, i) => ({ slot, player: assigned[i] }));
}

function shortSurname(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || name;
  return parts[parts.length - 1];
}

interface TacticalPitchProps {
  players: Player[];
  formation: TacticFormation;
  onSwapPlayers: (idA: string, idB: string, slotA?: number, slotB?: number) => void;
  onChangePlayerPosition?: (playerId: string, nextPos: Position) => void;
  compact?: boolean;
}

const POSITION_CHOICES: Position[] = ['POR', 'DEF', 'MED', 'DEL'];

export function TacticalPitch({
  players,
  formation,
  onSwapPlayers,
  onChangePlayerPosition,
  compact = false,
}: TacticalPitchProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);

  const starters = useMemo(
    () => players.filter((p) => p.starter && !p.onLoan),
    [players]
  );
  const bench = useMemo(
    () =>
      players
        .filter((p) => !p.starter && !p.onLoan)
        .sort((a, b) => b.overall - a.overall),
    [players]
  );

  const slotPairs = useMemo(
    () => assignStartersToSlots(starters, formation),
    [starters, formation]
  );

  const adaptedCount = useMemo(
    () => slotPairs.filter((sp) => sp.player && sp.player.position !== sp.slot.line).length,
    [slotPairs]
  );

  const selectedPlayer = useMemo(
    () => (selectedId ? players.find((p) => p.id === selectedId) || null : null),
    [selectedId, players]
  );

  const handleSelectOrSwap = (targetId: string | null, targetSlot?: number) => {
    if (!selectedId) {
      if (!targetId) return;
      setSelectedId(targetId);
      setSelectedSlot(targetSlot ?? null);
      return;
    }

    if (selectedId === targetId) {
      setSelectedId(null);
      setSelectedSlot(null);
      return;
    }

    if (targetId) {
      onSwapPlayers(selectedId, targetId, selectedSlot ?? undefined, targetSlot);
    }
    setSelectedId(null);
    setSelectedSlot(null);
  };

  const handleDropOnSlot = (targetPlayer: Player | null, targetSlot: number) => {
    setHoverSlot(null);
    if (!dragId || !targetPlayer || dragId === targetPlayer.id) {
      setDragId(null);
      setDragSlot(null);
      return;
    }
    onSwapPlayers(dragId, targetPlayer.id, dragSlot ?? undefined, targetSlot);
    setDragId(null);
    setDragSlot(null);
    setSelectedId(null);
    setSelectedSlot(null);
  };

  return (
    <div className={`grid grid-cols-1 gap-4 ${compact ? '' : 'lg:grid-cols-[1.45fr_1fr]'}`}>
      {/* Pitch Canvas */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#10B981]" />
            <span>
              Arrastra o haz clic en dos jugadores para intercambiarlos de posición en el campo.
            </span>
          </div>
          <div className="font-mono text-[11px] tabular-nums">
            <span className="text-[#F0F4F8]">{formation}</span>
            {adaptedCount > 0 ? (
              <span className="ml-2 text-[#FBBF24]">· {adaptedCount} fuera de línea</span>
            ) : (
              <span className="ml-2 text-[#34D399]">· Química natural</span>
            )}
          </div>
        </div>

        <div
          className={`relative w-full overflow-hidden rounded-xl border border-[#1E3B2F] select-none ${
            compact ? 'h-[360px]' : 'h-[430px] sm:h-[460px]'
          }`}
          style={{
            background:
              'repeating-linear-gradient(180deg, #0D261D 0px, #0D261D 38px, #0B2119 38px, #0B2119 76px)',
          }}
        >
          {/* Pitch Markings */}
          <div className="pointer-events-none absolute inset-3 rounded-lg border border-white/20" />
          {/* Halfway line */}
          <div className="pointer-events-none absolute inset-x-3 top-1/2 h-px bg-white/20" />
          {/* Center circle */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/35" />
          {/* Top penalty box */}
          <div className="pointer-events-none absolute left-1/2 top-3 h-20 w-[52%] -translate-x-1/2 border-x border-b border-white/20" />
          <div className="pointer-events-none absolute left-1/2 top-3 h-8 w-[26%] -translate-x-1/2 border-x border-b border-white/15" />
          {/* Bottom penalty box */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 h-20 w-[52%] -translate-x-1/2 border-x border-t border-white/20" />
          <div className="pointer-events-none absolute bottom-3 left-1/2 h-8 w-[26%] -translate-x-1/2 border-x border-t border-white/15" />

          {/* Slots / Players */}
          {slotPairs.map(({ slot, player }) => {
            const isSelected = Boolean(player && selectedId === player.id);
            const isHover = hoverSlot === slot.index;
            const isOutOfPos = Boolean(player && player.position !== slot.line);

            return (
              <div
                key={slot.index}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                onDragOver={(e) => {
                  e.preventDefault();
                  if (hoverSlot !== slot.index) setHoverSlot(slot.index);
                }}
                onDragLeave={() => {
                  if (hoverSlot === slot.index) setHoverSlot(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnSlot(player, slot.index);
                }}
              >
                {player ? (
                  <button
                    type="button"
                    draggable
                    onDragStart={() => {
                      setDragId(player.id);
                      setDragSlot(slot.index);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setDragSlot(null);
                      setHoverSlot(null);
                    }}
                    onClick={() => handleSelectOrSwap(player.id, slot.index)}
                    title={`${player.name} (${player.position} · Med ${player.overall})${
                      isOutOfPos ? ` — Jugando como ${slot.line} (${slot.role})` : ''
                    }`}
                    className={`group flex flex-col items-center cursor-grab active:cursor-grabbing transition-transform focus:outline-none ${
                      isSelected ? 'scale-110' : isHover ? 'scale-110' : 'hover:scale-105'
                    }`}
                  >
                    <div
                      className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 font-display text-lg font-bold tabular-nums shadow-md transition-colors ${
                        isSelected
                          ? 'border-[#34D399] bg-[#10B981] text-[#042117]'
                          : isHover
                          ? 'border-[#34D399] bg-[#14533D] text-white'
                          : isOutOfPos
                          ? 'border-[#F59E0B] bg-[#131E2A]/95 text-[#FDE68A]'
                          : slot.line === 'POR'
                          ? 'border-[#38BDF8] bg-[#0F2638]/95 text-[#E0F2FE]'
                          : 'border-[#E2E8F0]/80 bg-[#0F1924]/95 text-[#F0F4F8]'
                      }`}
                    >
                      {player.overall}
                      <span
                        className={`absolute -top-1.5 -right-2 rounded px-1 py-0 text-[9px] font-mono font-bold leading-tight ${
                          isOutOfPos
                            ? 'bg-[#F59E0B] text-[#111827]'
                            : 'bg-[#1E2B3A] text-[#CBD5E1]'
                        }`}
                      >
                        {slot.role}
                      </span>
                    </div>
                    <span
                      className={`mt-1 max-w-[82px] truncate rounded px-1.5 py-0.5 text-[11px] font-medium leading-none shadow-sm ${
                        isSelected
                          ? 'bg-[#10B981] text-[#042117]'
                          : 'bg-[#091218]/90 text-[#F0F4F8]'
                      }`}
                    >
                      {shortSurname(player.name)}
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-col items-center opacity-60">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-white/35 bg-black/25 text-[10px] font-mono text-white/80">
                      {slot.role}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Selected player quick bar */}
        {selectedPlayer && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#10B981]/45 bg-[#10B981]/10 px-3 py-2 text-xs">
            <div className="text-[#E2E8F0]">
              Seleccionado: <strong className="text-white">{selectedPlayer.name}</strong>{' '}
              <span className="font-mono text-[#34D399]">
                ({selectedPlayer.position} · {selectedPlayer.overall})
              </span>
              <span className="ml-2 text-[#A7F3D0]">
                — haz clic en otro jugador para intercambiarlo.
              </span>
            </div>
            <div className="flex items-center gap-2">
              {onChangePlayerPosition && (
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-[#94A3B8]">Posición:</span>
                  {POSITION_CHOICES.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => onChangePlayerPosition(selectedPlayer.id, pos)}
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold cursor-pointer ${
                        selectedPlayer.position === pos
                          ? 'bg-[#10B981] text-[#042117]'
                          : 'bg-[#0D141D] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setSelectedSlot(null);
                }}
                className="text-[11px] text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bench Panel */}
      {!compact && (
        <div className="flex flex-col rounded-xl border border-[#1E2B3A] bg-[#111923] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1E2B3A] px-4 py-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F0F4F8] leading-tight">
                Banquillo disponible ({bench.length})
              </h2>
              <p className="text-[11px] text-[#7C8EA3]">
                Arrastra un suplente al campo o haz clic para relevar
              </p>
            </div>
          </div>

          <div className="max-h-[405px] overflow-y-auto divide-y divide-[#1A2533]">
            {bench.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#7C8EA3]">
                No hay jugadores disponibles en el banquillo.
              </p>
            ) : (
              bench.map((p) => {
                const isSelected = selectedId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    draggable
                    onDragStart={() => {
                      setDragId(p.id);
                      setDragSlot(null);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setDragSlot(null);
                      setHoverSlot(null);
                    }}
                    onClick={() => handleSelectOrSwap(p.id)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#10B981]/16 text-white'
                        : 'hover:bg-[#172230] text-[#CBD5E1]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#F0F4F8]">
                        {p.name}
                      </div>
                      <div className="font-mono text-[11px] text-[#7C8EA3] tabular-nums">
                        <span className="text-[#CBD5E1] font-semibold">{p.position}</span>
                        {' · '}
                        {p.age}a
                        {' · '}
                        Forma{' '}
                        <span
                          className={
                            p.form === 'Óptima'
                              ? 'text-[#34D399]'
                              : p.form === 'Baja'
                              ? 'text-[#F87171]'
                              : 'text-[#94A3B8]'
                          }
                        >
                          {p.form}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-display text-2xl font-bold leading-none text-[#F0F4F8] tabular-nums">
                        {p.overall}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

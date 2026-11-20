export interface SeatingLocation {
  labNo: string;
  floor: string;
  block: string;
  raw: string;
}

export function parseSeatingLocation(room: string | null | undefined): SeatingLocation | null {
  if (!room || !room.trim()) return null;
  const raw = room.trim();

  const parts = raw
    .split(/[,·|•]/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 3) {
    return {
      labNo: parts[0],
      floor: parts[1],
      block: parts[2],
      raw,
    };
  } else if (parts.length === 2) {
    return {
      labNo: parts[0],
      floor: parts[1],
      block: 'Academic Block',
      raw,
    };
  } else {
    const lab = parts[0];
    let inferredFloor = 'Ground Floor';
    const numMatch = lab.match(/(\d+)/);
    if (numMatch) {
      const num = parseInt(numMatch[1], 10);
      if (num >= 100 && num < 200) inferredFloor = '1st Floor';
      else if (num >= 200 && num < 300) inferredFloor = '2nd Floor';
      else if (num >= 300 && num < 400) inferredFloor = '3rd Floor';
    }
    return {
      labNo: lab,
      floor: inferredFloor,
      block: 'Main Block',
      raw,
    };
  }
}

export function formatSeatingLocation(labNo: string, floor: string, block: string): string {
  const parts = [labNo.trim(), floor.trim(), block.trim()].filter(Boolean);
  return parts.join(', ');
}

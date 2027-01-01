const BASE64 =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeFirstVlq(segment: string): { value: number; length: number } {
  let encoded = 0;
  let length = 0;
  let digit: number;
  do {
    digit = BASE64.indexOf(segment[length]);
    encoded += (digit & 31) << (length * 5);
    length++;
  } while (digit & 32);
  return { value: encoded & 1 ? -(encoded >> 1) : encoded >> 1, length };
}

function encodeVlq(value: number): string {
  let remaining = value < 0 ? (-value << 1) | 1 : value << 1;
  let encoded = "";
  do {
    let digit = remaining & 31;
    remaining >>= 5;
    if (remaining > 0) digit |= 32;
    encoded += BASE64[digit];
  } while (remaining > 0);
  return encoded;
}

export type LineEdit = {
  line: number;
  startColumn: number;
  endColumn: number;
  newLength: number;
};

/**
 * Moves the generated columns that come after the edits. The generated column is
 * the first field of a segment and it's the only one that is relative to the line,
 * so the rest of every segment stays as it is.
 *
 * The edits have to be sorted by their position.
 */
export function applyEditsToMappings(
  mappings: string,
  edits: readonly LineEdit[]
): string {
  const lines = mappings.split(";");
  const editsByLine = new Map<number, LineEdit[]>();
  for (const edit of edits) {
    const lineEdits = editsByLine.get(edit.line);
    if (lineEdits) {
      lineEdits.push(edit);
    } else {
      editsByLine.set(edit.line, [edit]);
    }
  }
  for (const [line, lineEdits] of editsByLine) {
    if (!lines[line]) continue;
    let column = 0;
    let previousNewColumn = 0;
    lines[line] = lines[line]
      .split(",")
      .map((segment) => {
        const { value, length } = decodeFirstVlq(segment);
        column += value;
        const newColumn = getNewColumn(column, lineEdits);
        const newSegment =
          encodeVlq(newColumn - previousNewColumn) + segment.slice(length);
        previousNewColumn = newColumn;
        return newSegment;
      })
      .join(",");
  }
  return lines.join(";");
}

function getNewColumn(column: number, edits: LineEdit[]): number {
  let shift = 0;
  for (const { startColumn, endColumn, newLength } of edits) {
    if (column <= startColumn) break;
    if (column < endColumn) {
      return startColumn + shift;
    }
    shift += newLength - (endColumn - startColumn);
  }
  return column + shift;
}

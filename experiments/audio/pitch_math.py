import math

NOTE_NAMES = [
    "C", "C#", "D", "D#", "E", "F",
    "F#", "G", "G#", "A", "A#", "B"
]

A4_FREQUENCY = 440
A4_MIDI = 69


def frequency_to_note(frequency):
    midi = round(
        A4_MIDI + 12 * math.log2(
            frequency / A4_FREQUENCY
        )
    )

    note = NOTE_NAMES[midi % 12]
    octave = midi // 12 - 1

    return f"{note}{octave}"


def note_to_frequency(note):
    note_name = note[:-1]
    octave = int(note[-1])

    midi = (
        (octave + 1) * 12
        + NOTE_NAMES.index(note_name)
    )

    return A4_FREQUENCY * 2 ** (
        (midi - A4_MIDI) / 12
    )


def calculate_cents(actual, target):
    return 1200 * math.log2(actual / target)


if __name__ == "__main__":
    print(frequency_to_note(440))
    print(frequency_to_note(261.63))
    print(frequency_to_note(392))

    print(note_to_frequency("A4"))
    print(note_to_frequency("C4"))

    print(calculate_cents(432, 440))
    print(calculate_cents(448, 440))
    print(calculate_cents(440, 440))
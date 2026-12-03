<script setup lang="ts">
import { computed } from 'vue'
import {
  clampChromaToGamut,
  hexToOklch,
  oklchToHex,
  roundHue,
} from '../../composables/useColorMath'
import { polarToCartesian, type Point } from '../../helpers/math'

const props = defineProps<{ colors: { label: string; hex: string }[] }>()

const VIEWBOX_SIZE = 210
const CENTER: Point = { x: 105, y: 105 }
const WHEEL_RADIUS = 70
const RING_SEGMENT_COUNT = 36
const RING_SEGMENT_DEGREES = 360 / RING_SEGMENT_COUNT
const RING_LIGHTNESS = 0.68
const RING_CHROMA = 0.13
const BASE_MARKER_RADIUS = 7
const MARKER_RADIUS = 5.5
const BASE_HALO_RADIUS = 10.5
const STACK_OFFSET = 14
const LABEL_OFFSET = 21
const TICK_ANGLES = [0, 90, 180, 270] as const
const TICK_INNER_OFFSET = 10
const TICK_OUTER_OFFSET = 4

const spectrumSegments = Array.from({ length: RING_SEGMENT_COUNT }, (_, index) => {
  const startAngle = index * RING_SEGMENT_DEGREES
  const endAngle = startAngle + RING_SEGMENT_DEGREES + 0.8
  const midAngle = startAngle + RING_SEGMENT_DEGREES / 2
  const start = polarToCartesian(CENTER, WHEEL_RADIUS, startAngle)
  const end = polarToCartesian(CENTER, WHEEL_RADIUS, endAngle)
  const color = oklchToHex(clampChromaToGamut({ l: RING_LIGHTNESS, c: RING_CHROMA, h: midAngle }))

  return {
    key: index,
    d: `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    color,
  }
})

const ticks = TICK_ANGLES.map((angle) => ({
  angle,
  inner: polarToCartesian(CENTER, WHEEL_RADIUS - TICK_INNER_OFFSET, angle),
  outer: polarToCartesian(CENTER, WHEEL_RADIUS - TICK_OUTER_OFFSET, angle),
}))

const points = computed(() => {
  const stackCounts = new Map<number, number>()
  const seenHues = new Set<number>()

  return props.colors.map((color, index) => {
    const hue = roundHue(hexToOklch(color.hex).h)
    const stackIndex = stackCounts.get(hue) ?? 0
    stackCounts.set(hue, stackIndex + 1)

    const showLabel = !seenHues.has(hue)
    seenHues.add(hue)

    return {
      label: color.label,
      hex: color.hex,
      hue,
      isBase: index === 0,
      showLabel,
      marker: polarToCartesian(CENTER, WHEEL_RADIUS - stackIndex * STACK_OFFSET, hue),
      labelPoint: polarToCartesian(CENTER, WHEEL_RADIUS + LABEL_OFFSET, hue),
    }
  })
})

const harmonyPolygonPoints = computed(() => {
  const uniquePoints = points.value.filter((point) => point.showLabel)
  if (uniquePoints.length < 2) return ''

  return uniquePoints
    .map((point) => `${point.marker.x.toFixed(2)},${point.marker.y.toFixed(2)}`)
    .join(' ')
})

const accessibleLabel = computed(() => {
  const angles = points.value
    .filter((point) => point.showLabel)
    .map((point) => `${point.hue}°`)
    .join(', ')

  return angles ? `OKLCH hue wheel with hues at ${angles}` : 'OKLCH hue wheel'
})
</script>

<template>
  <svg
    :viewBox="`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`"
    class="hue-wheel"
    role="img"
    :aria-label="accessibleLabel"
  >
    <circle :cx="CENTER.x" :cy="CENTER.y" :r="WHEEL_RADIUS - 14" class="hue-wheel__inner-guide" />

    <path
      v-for="segment in spectrumSegments"
      :key="segment.key"
      :d="segment.d"
      :stroke="segment.color"
      class="hue-wheel__spectrum"
    />

    <line
      v-for="tick in ticks"
      :key="tick.angle"
      :x1="tick.inner.x"
      :y1="tick.inner.y"
      :x2="tick.outer.x"
      :y2="tick.outer.y"
      class="hue-wheel__tick"
    />

    <polygon
      v-if="harmonyPolygonPoints"
      :points="harmonyPolygonPoints"
      class="hue-wheel__geometry"
    />

    <circle :cx="CENTER.x" :cy="CENTER.y" r="2.2" class="hue-wheel__origin" />

    <g v-for="point in points" :key="point.label">
      <line
        :x1="CENTER.x"
        :y1="CENTER.y"
        :x2="point.marker.x"
        :y2="point.marker.y"
        class="hue-wheel__spoke"
        :stroke="point.hex"
      />
      <circle
        v-if="point.isBase"
        :cx="point.marker.x"
        :cy="point.marker.y"
        :r="BASE_HALO_RADIUS"
        class="hue-wheel__base-halo"
        :stroke="point.hex"
      />
      <circle
        :cx="point.marker.x"
        :cy="point.marker.y"
        :r="point.isBase ? BASE_MARKER_RADIUS : MARKER_RADIUS"
        :fill="point.hex"
        class="hue-wheel__marker"
      />
      <text
        v-if="point.showLabel"
        :x="point.labelPoint.x"
        :y="point.labelPoint.y"
        class="hue-wheel__label"
        text-anchor="middle"
        dominant-baseline="central"
      >
        {{ point.hue }}&deg;
      </text>
    </g>
  </svg>
</template>

<style scoped>
.hue-wheel {
  width: 100%;
  max-width: 12.5rem;
  display: block;
  forced-color-adjust: none;
}

.hue-wheel__inner-guide {
  fill: none;
  stroke: var(--border-subtle);
  stroke-width: 1;
  stroke-dasharray: 2 3;
}

.hue-wheel__spectrum {
  fill: none;
  stroke-width: 5.5;
  opacity: 0.72;
}

.hue-wheel__tick {
  stroke: var(--border-default);
  stroke-width: 1;
}

.hue-wheel__geometry {
  fill: color-mix(in oklch, var(--color-primary) 10%, transparent);
  stroke: color-mix(in oklch, var(--color-text) 32%, transparent);
  stroke-width: 1.2;
  stroke-linejoin: round;
}

.hue-wheel__origin {
  fill: var(--border-strong);
}

.hue-wheel__spoke {
  stroke-width: 1.4;
  opacity: 0.5;
}

.hue-wheel__base-halo {
  fill: none;
  stroke-width: 1.5;
  opacity: 0.55;
}

.hue-wheel__marker {
  stroke: var(--color-surface);
  stroke-width: 2.2;
}

.hue-wheel__label {
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-variant-numeric: tabular-nums;
  fill: var(--text-secondary);
}
</style>

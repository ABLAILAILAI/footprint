import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS, CHART_PALETTE, TOOLTIP_PROPS } from './chartTheme'

// Every row carries the full, real category breakdown for that month
// (in `__categories`) regardless of display mode — the tooltip and the
// click handler both read from that same source, never from the
// mode-dependent bar height, so switching Count/Percent can never make
// them disagree with each other.
function buildChartData(months, mode) {
  return months.map((m) => {
    const row = {
      label: m.label,
      __month: m.month,
      __total: m.total,
      __lowData: m.lowData,
      __categories: m.categories,
    }
    for (const category of m.categories) {
      row[category.label] = mode === 'percent' ? (category.percent ?? 0) : category.count
    }
    return row
  })
}

function TimelineTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null

  return (
    <div style={TOOLTIP_PROPS.contentStyle}>
      <div style={TOOLTIP_PROPS.labelStyle}>
        {row.label}
        {row.__lowData && ' · Limited Data'}
      </div>
      {row.__total === 0 ? (
        <div style={TOOLTIP_PROPS.itemStyle}>No recorded activity</div>
      ) : (
        row.__categories
          .filter((c) => c.count > 0)
          .map((c) => (
            <div style={TOOLTIP_PROPS.itemStyle} key={c.label}>
              {c.label}: {c.count} ({c.percent}%)
            </div>
          ))
      )}
    </div>
  )
}

// A stacked-bar view of interest categories by month. Zero-event months
// are included as empty bars (a real gap, not hidden), and months with
// 1-4 events render slightly dimmer as a plain, disclosed readability
// cutoff — not a claim about statistical significance. Clicking a
// segment hands back that exact month+category's real count and
// members, for the caller to feed into CategoryDrilldown.
function InterestTimelineStat({
  months,
  categoryLabels,
  mode,
  height = 260,
  highlightedCategory,
  onSegmentClick,
}) {
  const chartData = buildChartData(months, mode)
  const showEveryNthTick = Math.max(1, Math.ceil(chartData.length / 8))

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: -20 }}>
        <XAxis
          dataKey="label"
          tick={{ fill: CHART_COLORS.muted, fontSize: 10 }}
          interval={showEveryNthTick - 1}
          axisLine={{ stroke: CHART_COLORS.grid }}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: CHART_COLORS.muted, fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          domain={mode === 'percent' ? [0, 100] : undefined}
          tickFormatter={mode === 'percent' ? (v) => `${v}%` : undefined}
        />
        <Tooltip {...TOOLTIP_PROPS} content={<TimelineTooltip />} cursor={{ fill: 'rgba(240, 162, 76, 0.06)' }} />
        {categoryLabels.map((label, index) => (
          <Bar
            key={label}
            dataKey={label}
            stackId="months"
            fill={CHART_PALETTE[index % CHART_PALETTE.length]}
            cursor="pointer"
            animationDuration={300}
            onClick={(row) => {
              const category = row.__categories.find((c) => c.label === label)
              onSegmentClick?.({
                month: row.__month,
                monthLabel: row.label,
                category: label,
                count: category?.count ?? 0,
                members: category?.members ?? [],
              })
            }}
          >
            {chartData.map((row) => (
              <Cell
                key={row.__month}
                fillOpacity={
                  highlightedCategory && highlightedCategory !== label
                    ? 0.15
                    : row.__lowData
                      ? 0.55
                      : 0.9
                }
              />
            ))}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

export default InterestTimelineStat

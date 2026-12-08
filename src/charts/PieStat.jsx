import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { CHART_PALETTE, CHART_COLORS, TOOLTIP_PROPS } from './chartTheme'

// A donut chart for ranked categorical counts (top channels, interest
// categories) — an alternate to BarStat's horizontal bars, for reading
// relative share at a glance instead of absolute counts. onItemClick is
// optional — pass it to make slices tappable (e.g. for drill-down);
// left out, the chart is purely a display.
function PieStat({ items, height = 260, onItemClick }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <Pie
          data={items}
          dataKey="count"
          nameKey="label"
          innerRadius="42%"
          outerRadius="72%"
          paddingAngle={2}
          animationDuration={400}
          onClick={onItemClick ? (data) => onItemClick(data.label) : undefined}
          cursor={onItemClick ? 'pointer' : undefined}
        >
          {items.map((item, index) => (
            <Cell key={item.label} fill={CHART_PALETTE[index % CHART_PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip {...TOOLTIP_PROPS} formatter={(value, name) => [value, name]} />
        <Legend
          verticalAlign="bottom"
          align="center"
          iconType="circle"
          wrapperStyle={{ color: CHART_COLORS.textSecondary, fontSize: 12 }}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}

export default PieStat

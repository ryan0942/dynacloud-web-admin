import { useRef } from 'react'

const toMs = (iso: string) => new Date(iso).getTime()

/** 開始時間晚於結束時間（相同時間可以） */
const isAfter = (start: string, end: string) =>
  !!start && !!end && toMs(start) > toMs(end)

/**
 * 開始 / 結束時間（ISO 字串）的連動：開始時間被移到結束之後時，把結束時間往後推，保持原本的活動長度。
 *
 * 活動長度只在改結束時間時更新；第一次改開始時間時，用當時的起訖時間算。
 * 不能每次都用上一個開始時間重算：用打字輸入時每打一個數字就觸發一次 onChange
 * （例如小時打 16 會先變成 01 再變成 16），中間值會把長度算錯。
 */
export const useStartEndTime = (
  start: string,
  end: string,
  onChange: (range: { start: string; end: string }) => void
) => {
  const durationRef = useRef<number | null>(null)

  const changeStart = (nextStart: string) => {
    if (durationRef.current === null && start && end && !isAfter(start, end)) {
      durationRef.current = toMs(end) - toMs(start)
    }
    const nextEnd = isAfter(nextStart, end)
      ? new Date(toMs(nextStart) + (durationRef.current ?? 0)).toISOString()
      : end
    onChange({ start: nextStart, end: nextEnd })
  }

  const changeEnd = (nextEnd: string) => {
    durationRef.current =
      start && !isAfter(start, nextEnd) ? toMs(nextEnd) - toMs(start) : null
    onChange({ start, end: nextEnd })
  }

  return { changeStart, changeEnd, isStartAfterEnd: isAfter(start, end) }
}

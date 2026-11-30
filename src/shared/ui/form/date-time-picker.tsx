'use client'

import { DatePicker } from '@heroui/react'
import {
  type CalendarDateTime,
  getLocalTimeZone,
  parseAbsoluteToLocal,
  type ZonedDateTime
} from '@internationalized/date'

interface DateTimePickerProps {
  label: string
  /** ISO 8601 字串，空字串代表未填 */
  value: string
  /** 回傳 ISO 8601 字串（UTC） */
  onChange: (value: string) => void
  isRequired?: boolean
  /** 可選的最早時間（ISO 字串，含當下），月曆會停用更早的日期 */
  minValue?: string
  /** 可選的最晚時間（ISO 字串，含當下），月曆會停用更晚的日期 */
  maxValue?: string
  isInvalid?: boolean
  errorMessage?: string
}

const toDateValue = (iso?: string) =>
  iso ? parseAbsoluteToLocal(iso) : undefined

/** 日期時間選擇（到分鐘、24 小時制），值以 ISO 字串進出 */
export default function DateTimePicker({
  label,
  value,
  onChange,
  isRequired,
  minValue,
  maxValue,
  isInvalid,
  errorMessage
}: DateTimePickerProps) {
  return (
    <DatePicker
      label={label}
      labelPlacement="outside"
      hideTimeZone
      showMonthAndYearPickers
      granularity="minute"
      isRequired={isRequired}
      hourCycle={24}
      disableAnimation
      // 固定月曆高度：月曆會依月份週數（4–6 週）和是否展開年月選擇器而變高變矮，
      // 欄位下方空間不夠往上翻時，高度一變 react-aria 就會重新判斷、把月曆跳到欄位另一側，
      // 剛點的位置就落在月曆外面，月曆直接關掉（展開年月選擇器後點不到選項）。
      // 數字是 HeroUI 預設尺寸：格子區 6 週 = 6×36 + 36；整個月曆 = 標題 48 + 格子區 260 + 時間欄位 48。
      // justify-start：HeroUI 預設垂直置中，內容變矮時標題會往下移，點標題收起時會點空
      classNames={{ popoverContent: 'min-h-[356px] justify-start' }}
      calendarProps={{ classNames: { gridWrapper: 'min-h-[260px]' } }}
      value={toDateValue(value) ?? null}
      minValue={toDateValue(minValue)}
      maxValue={toDateValue(maxValue)}
      isInvalid={isInvalid}
      errorMessage={errorMessage}
      onChange={(date) => {
        if (date) {
          const jsDate = (date as ZonedDateTime | CalendarDateTime).toDate(
            getLocalTimeZone()
          )
          onChange(jsDate.toISOString())
        }
      }}
    />
  )
}

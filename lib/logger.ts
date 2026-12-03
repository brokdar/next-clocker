import "server-only"
import pino from "pino"

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  // Call sites log `{ error }`; serialize it like `err` so message and stack
  // show up instead of `{}`
  serializers: { error: pino.stdSerializers.err },
})

export const dbLogger = logger.child({ module: "db" })
export const calendarLogger = logger.child({ module: "calendar" })
export const statisticsLogger = logger.child({ module: "statistics" })
export const actionsLogger = logger.child({ module: "actions" })

export default logger

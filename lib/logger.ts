import "server-only"
import pino from "pino"

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
})

export const dbLogger = logger.child({ module: "db" })
export const calendarLogger = logger.child({ module: "calendar" })
export const statisticsLogger = logger.child({ module: "statistics" })
export const actionsLogger = logger.child({ module: "actions" })

export default logger

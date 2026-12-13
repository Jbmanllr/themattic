// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { CardsActivityGoal } from "./activity-goal"
import { CardsCalendar } from "./calendar"
import { CardsChat } from "./chat"
import { CardsCookieSettings } from "./cookie-settings"
import { CardsCreateAccount } from "./create-account"
import { CardsExerciseMinutes } from "./exercise-minutes"
import { CardsForms } from "./forms"
import { CardsPayments } from "./payments"
import { CardsReportIssue } from "./report-issue"
import { CardsShare } from "./share"
import { CardsStats } from "./stats"
import { CardsTeamMembers } from "./team-members"
import { DatePickerWithRange } from "./date-picker-with-range"
import { GithubCard } from "./github-card"

export default function CardsDemo() {
  return (
    <div className="grid items-start gap-4 p-2 @xl:px-4 @xl:pt-1 @3xl:grid-cols-2">
      <div className="@container grid min-w-0 gap-4">
        <CardsShare />
        <CardsStats />
        <div className="grid gap-4 @2xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <CardsForms />
            <CardsTeamMembers />
            <CardsCookieSettings />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <CardsChat />
            <GithubCard />
            <DatePickerWithRange />
          </div>
        </div>
      </div>
      <div className="@container grid min-w-0 grid-cols-1 gap-4">
        <CardsCreateAccount />
        <div className="@container/activity grid">
          <div className="grid gap-4 @xl/activity:grid-cols-[auto_1fr]">
            <CardsCalendar />
            <CardsActivityGoal />
          </div>
        </div>
        <CardsExerciseMinutes />
        <CardsPayments />
        <CardsReportIssue />
      </div>
    </div>
  )
}

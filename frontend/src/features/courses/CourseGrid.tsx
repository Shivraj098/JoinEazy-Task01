import { Link } from "react-router";
import { ProgressBar } from "../../components/ui";
import { formatDate, plural } from "../../lib/format";
import type { CourseCard } from "../../lib/types";

export function CourseGrid({ courses, staff }: { courses: CourseCard[]; staff: boolean }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => {
        const { summary } = course;
        return (
          <li key={course.id} className="flex">
            <Link
              to={`/courses/${course.id}`}
              className="flex w-full flex-col rounded-lg border border-line border-t-4 border-t-brand bg-white p-5 transition-colors hover:border-brand"
            >
              <span className="text-sm font-semibold text-brand">{course.code}</span>
              <h2 className="font-serif text-xl font-semibold break-words">{course.title}</h2>
              <p className="text-muted">
                {staff ? plural(course.studentCount, "student") : course.professor.name}
              </p>

              <div className="mt-auto pt-5">
                {summary.total > 0 ? (
                  <>
                    <p className="mb-2 flex justify-between gap-2 text-sm">
                      <span>
                        {summary.submitted} of {summary.total} submitted
                      </span>
                      <span className="font-semibold">{summary.completionPercentage}%</span>
                    </p>
                    <ProgressBar
                      value={summary.completionPercentage}
                      label={`${course.title} submission progress`}
                    />
                  </>
                ) : (
                  <p className="text-sm text-muted">
                    {course.assignmentCount === 0 ? "No assignments yet" : "Nothing to submit yet"}
                  </p>
                )}
                <p className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-muted">
                  <span>{plural(course.assignmentCount, "assignment")}</span>
                  {summary.overdue > 0 ? (
                    <span className="font-semibold text-over">{summary.overdue} overdue</span>
                  ) : (
                    course.nextDueAt && <span>Next due {formatDate(course.nextDueAt)}</span>
                  )}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

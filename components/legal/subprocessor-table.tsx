import { SUBPROCESSORS } from "@/lib/legal/subprocessors";

export function SubprocessorTable() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 md:hidden">
        {SUBPROCESSORS.map((processor) => (
          <article
            className="rounded-2xl border border-border/60 bg-card p-4"
            key={processor.name}
          >
            <h3 className="font-medium">{processor.name}</h3>
            <dl className="mt-3 grid gap-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Purpose</dt>
                <dd className="text-foreground/90">{processor.purpose}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Data processed</dt>
                <dd className="text-foreground/90">{processor.data}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Location</dt>
                <dd className="text-foreground/90">{processor.location}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-2xl border border-border/60 md:block">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="sr-only">
            Yed sub-processors, the purpose of each engagement, the data
            processed, and the processing location
          </caption>
          <thead className="bg-card">
            <tr className="border-border/60 border-b">
              <th className="px-4 py-3 font-medium" scope="col">
                Provider
              </th>
              <th className="px-4 py-3 font-medium" scope="col">
                Purpose
              </th>
              <th className="px-4 py-3 font-medium" scope="col">
                Data processed
              </th>
              <th className="px-4 py-3 font-medium" scope="col">
                Location
              </th>
            </tr>
          </thead>
          <tbody>
            {SUBPROCESSORS.map((processor) => (
              <tr
                className="border-border/60 border-b last:border-b-0"
                key={processor.name}
              >
                <th className="px-4 py-3 align-top font-medium" scope="row">
                  {processor.name}
                </th>
                <td className="px-4 py-3 align-top text-foreground/90">
                  {processor.purpose}
                </td>
                <td className="px-4 py-3 align-top text-foreground/90">
                  {processor.data}
                </td>
                <td className="px-4 py-3 align-top text-foreground/90">
                  {processor.location}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

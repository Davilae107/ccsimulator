import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCostReport, listAcademies } from "@/lib/services/management";
import { requireRole } from "@/lib/session";
import { AcademyActiveToggle, AcademyRowForm, CreateAcademyForm } from "./academy-forms";

export const metadata: Metadata = { title: "Admin" };

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
const num = (n: number) => n.toLocaleString("en-US");

export default async function AdminPage() {
  const user = await requireRole("super_admin");
  const [academies, costs] = await Promise.all([listAcademies(user), getCostReport(user)]);

  const months = [...new Set(costs.map((c) => c.month))];
  const totals = months.map((month) => {
    const rows = costs.filter((c) => c.month === month);
    return {
      month,
      calls: rows.reduce((a, r) => a + r.calls, 0),
      tokensIn: rows.reduce((a, r) => a + r.tokensIn, 0),
      tokensOut: rows.reduce((a, r) => a + r.tokensOut, 0),
      costUsd: rows.reduce((a, r) => a + r.costUsd, 0),
    };
  });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Admin</h1>
        <p className="text-muted-foreground">Academies, limits and AI costs.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New academy</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateAcademyForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Academies</CardTitle>
          <CardDescription>
            Edit the name, time zone (used for daily limits, streaks and rankings) and the daily call limit per student.
            Changes apply immediately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table data-testid="academies-table">
            <TableHeader>
              <TableRow>
                <TableHead>Academy</TableHead>
                <TableHead>Users</TableHead>
                <TableHead>Name · time zone · daily limit</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {academies.map((a) => (
                <TableRow key={a.id} data-testid={`academy-${a.slug}`}>
                  <TableCell>
                    <div className="font-medium">{a.name}</div>
                    <div className="flex gap-1 text-xs text-muted-foreground">
                      /{a.slug}
                      {a.isGeneral && <Badge variant="secondary">General</Badge>}
                      {!a.active && <Badge variant="outline">Inactive</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>{a._count.users}</TableCell>
                  <TableCell>
                    <AcademyRowForm academy={a} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/teacher?academy=${a.id}`}
                        className="inline-flex h-7 items-center rounded-md border px-2.5 text-[0.8rem] hover:bg-muted"
                      >
                        Users & codes
                      </Link>
                      <AcademyActiveToggle academyId={a.id} active={a.active} disabled={a.isGeneral} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI cost by academy and month</CardTitle>
          <CardDescription>Tokens and cost of every call, evaluation and translation (months in UTC).</CardDescription>
        </CardHeader>
        <CardContent>
          {costs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No calls yet.</p>
          ) : (
            <Table data-testid="cost-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead>Academy</TableHead>
                  <TableHead className="text-right">Calls</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Tokens in</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Tokens out</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {months.map((month) => {
                  const total = totals.find((t) => t.month === month)!;
                  return [
                    ...costs
                      .filter((c) => c.month === month)
                      .map((c) => (
                        <TableRow key={`${month}-${c.academyId}`}>
                          <TableCell>{month}</TableCell>
                          <TableCell>{c.academyName}</TableCell>
                          <TableCell className="text-right">{num(c.calls)}</TableCell>
                          <TableCell className="hidden text-right sm:table-cell">{num(c.tokensIn)}</TableCell>
                          <TableCell className="hidden text-right sm:table-cell">{num(c.tokensOut)}</TableCell>
                          <TableCell className="text-right">{usd(c.costUsd)}</TableCell>
                        </TableRow>
                      )),
                    <TableRow key={`${month}-total`} className="bg-muted/50 font-medium">
                      <TableCell>{month}</TableCell>
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right">{num(total.calls)}</TableCell>
                      <TableCell className="hidden text-right sm:table-cell">{num(total.tokensIn)}</TableCell>
                      <TableCell className="hidden text-right sm:table-cell">{num(total.tokensOut)}</TableCell>
                      <TableCell className="text-right" data-testid={`cost-total-${month}`}>
                        {usd(total.costUsd)}
                        {total.calls > 0 && (
                          <div className="text-xs font-normal text-muted-foreground">
                            {usd(total.costUsd / total.calls)} per call
                          </div>
                        )}
                      </TableCell>
                    </TableRow>,
                  ];
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

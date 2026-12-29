import { Mail } from "lucide-react";

import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import PublicLayout from "@/components/layout/PublicLayout";
import EditorCard from "@/components/editorial/EditorCard";
import { editors } from "@/components/editorial/editorData";
import { boardMembers } from "@/components/editorial/boardData";

export default function EditorialBoardPage() {
  return (
    <PublicLayout>
      <main id="main">
        <section className="relative isolate overflow-hidden border-b border-line bg-canvas pt-36 pb-14 lg:pt-44">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-grid opacity-60 mask-radial-fade" />
          </div>
          <Container width="wide">
            <Eyebrow>UJGSM · ISSN 3107-9326</Eyebrow>
            <h1 className="font-display mt-4 text-display-sm font-semibold text-navy-950 sm:text-display-md lg:text-display-lg">
              Editorial Board
            </h1>
            <p className="mt-6 max-w-3xl text-[17px] leading-8 text-ink-600">
              Universal Journal of Green Sci-Tech and Management (UJGSM), a
              peer-reviewed, open-access journal published by Universal Oneness
              Research Association (UORA) Publications.
            </p>
          </Container>
        </section>

        <section className="bg-white py-16 lg:py-20">
          <Container width="wide">
            <h2 className="font-display text-2xl font-semibold text-navy-950 sm:text-3xl">
              Editor-in-Chief &amp; Managing Editor
            </h2>
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {editors.map((editor) => (
                <EditorCard key={editor.id} editor={editor} />
              ))}
            </div>

            <h2 className="font-display mt-16 text-2xl font-semibold text-navy-950 sm:text-3xl">
              Editorial Board Members
            </h2>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {boardMembers.map((member) => (
                <li
                  key={member.email}
                  className="flex flex-col rounded-2xl border border-line bg-white p-6 shadow-sm"
                >
                  <h3 className="text-[17px] font-semibold leading-snug text-navy-950">
                    {member.name}
                  </h3>
                  {member.qualification && (
                    <p className="mt-1 text-[13px] text-ink-500">
                      {member.qualification}
                    </p>
                  )}
                  {member.designation && (
                    <p className="mt-2 text-[14px] font-medium leading-6 text-brand-700">
                      {member.designation}
                    </p>
                  )}
                  {member.affiliation && (
                    <p className="mt-2 text-[14px] leading-6 text-ink-600">
                      {member.affiliation}
                    </p>
                  )}
                  <div className="mt-auto pt-4">
                    <a
                      href={`mailto:${member.email}`}
                      className="flex items-start gap-2.5 border-t border-line pt-4 text-[13.5px] text-ink-600 transition-colors hover:text-brand-700"
                    >
                      <Mail aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-400" />
                      <span className="min-w-0 break-all">{member.email}</span>
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      </main>
    </PublicLayout>
  );
}

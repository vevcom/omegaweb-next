import StatTile from '@/components/UI/StatTile'
import type { JobAdStatistics } from '@/prisma-generated-pn-types'

/** How often a job ad was used, for those who may edit it. */
export default function JobAdStatisticsCard({ statistics }: { statistics: JobAdStatistics }) {
    return (
        <section className="mt-[2em]">
            <h2 className="text-xl mb-[1em]">Statistikk</h2>
            <div className="grid grid-cols-3 gap-2">
                <StatTile label="Vist i lister" value={statistics.shown} />
                <StatTile label="Åpnet" value={statistics.opened} />
                <StatTile label="Søk-klikk" value={statistics.applyClicked} />
            </div>
            <p className="mt-2 text-s text-base-content/80">Tallene er omtrentlige og anonyme.</p>
        </section>
    )
}

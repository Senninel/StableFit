import { ChevronRightIcon, SearchIcon, SearchXIcon } from 'lucide-react'

import type { FoodSearchResultDto } from '@/api/generated/model'
import { EmptyState } from '@/shared/components/EmptyState'
import { ErrorState } from '@/shared/components/ErrorState'
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Skeleton } from '@/shared/ui/skeleton'

import { MAX_QUERY_LENGTH, MIN_QUERY_LENGTH, useFoodSearch } from '../hooks/useFood'
import { foodErrorMessage, isQuotaExceeded } from '../lib/errors'
import { displayFoodName } from '../lib/summary'
import { QuotaNotice } from './QuotaNotice'

interface FoodSearchProps {
  query: string
  onQueryChange: (query: string) => void
  onPick: (food: FoodSearchResultDto) => void
}

/** Step 1 of adding food: type (searched after a pause, from 2 letters), then pick a result. */
export function FoodSearch({ query, onQueryChange, onPick }: Readonly<FoodSearchProps>) {
  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="food-search">Cauta aliment</FieldLabel>
        <div className="relative">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="food-search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={MAX_QUERY_LENGTH}
            className="pl-10"
            aria-describedby="food-search-hint"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        <FieldDescription id="food-search-hint">
          Baza de alimente este in engleza. De exemplu: egg, rice, chicken breast.
        </FieldDescription>
      </Field>

      <SearchResults query={query} onPick={onPick} />
    </div>
  )
}

function SearchResults({
  query,
  onPick,
}: Readonly<{ query: string; onPick: (food: FoodSearchResultDto) => void }>) {
  const { search, searchedQuery, tooShort, isWaiting } = useFoodSearch(query)

  if (tooShort) {
    return query.trim().length > 0 ? (
      <p className="text-base text-muted-foreground">
        Scrie cel putin {MIN_QUERY_LENGTH} litere ca sa incepem cautarea.
      </p>
    ) : null
  }

  if (search.isError && !isWaiting) {
    if (isQuotaExceeded(search.error)) return <QuotaNotice />
    return (
      <ErrorState
        title="Nu am putut cauta"
        message={foodErrorMessage(search.error)}
        onRetry={() => void search.refetch()}
      />
    )
  }

  if (isWaiting || !search.data) {
    return (
      <div aria-busy="true" aria-label="Se cauta alimentele" className="flex flex-col gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    )
  }

  if (search.data.length === 0) {
    return (
      <EmptyState
        icon={SearchXIcon}
        title="Niciun aliment gasit"
        description={`Nu am gasit nimic pentru "${searchedQuery}". Incearca alt cuvant, in engleza.`}
      />
    )
  }

  return (
    <section aria-label="Rezultate" className="flex flex-col gap-2">
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {search.data.length === 1 ? '1 rezultat' : `${search.data.length} rezultate`}
      </p>
      <ul className="flex flex-col gap-1">
        {search.data.map((food) => (
          <li key={food.spoonacularId}>
            <button
              type="button"
              className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-1 text-left text-base outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() => onPick(food)}
            >
              <FoodThumb url={food.imageUrl} />
              <span className="min-w-0 flex-1 break-words">{displayFoodName(food.name)}</span>
              <ChevronRightIcon
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground"
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FoodThumb({ url }: Readonly<{ url: string | null | undefined }>) {
  if (!url) return <span aria-hidden="true" className="size-10 shrink-0 rounded-md bg-muted" />
  return (
    <img
      src={url}
      alt=""
      width={40}
      height={40}
      loading="lazy"
      className="size-10 shrink-0 rounded-md bg-white object-contain"
    />
  )
}

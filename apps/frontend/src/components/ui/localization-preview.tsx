import { useId } from 'react'
import { useTranslation } from 'react-i18next'

const exampleDate = new Date('2026-01-15T12:00:00Z')

export function LocalizationPreview() {
  const { t } = useTranslation('gallery')
  const title = useId()

  return (
    <section
      className="page-card rounded-lg border bg-card"
      aria-labelledby={title}
    >
      <div>
        <h2 className="section-title" id={title}>
          {t('formatting')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('formatDescription')}
        </p>
      </div>
      <table className="preview-table text-sm" aria-labelledby={title}>
        <tbody>
          <tr>
            <th scope="row">{t('formatDate')}</th>
            <td>
              <time dateTime="2026-01-15">
                {t('dateValue', {
                  value: exampleDate,
                  formatParams: {
                    value: { dateStyle: 'long', timeZone: 'UTC' },
                  },
                })}
              </time>
            </td>
          </tr>
          <tr>
            <th scope="row">{t('formatNumber')}</th>
            <td>
              {t('numberValue', {
                value: 1234.5,
                formatParams: { value: { minimumFractionDigits: 2 } },
              })}
            </td>
          </tr>
          <tr>
            <th scope="row">{t('formatCount')}</th>
            <td>{t('itemCount', { count: 2 })}</td>
          </tr>
        </tbody>
      </table>
    </section>
  )
}

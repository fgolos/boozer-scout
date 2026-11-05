import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Settings from '@/components/Settings'
import { PREFS_KEY, usePrefs } from '@/lib/usePrefs'

afterEach(cleanup)

function PreferenceConsumer() {
  const [prefs] = usePrefs()
  return <output aria-label="Shared city">{prefs.city ?? 'Delivery only'}</output>
}

describe('Settings', () => {
  it('keeps the city hidden until opened and synchronises persisted preferences with other consumers', async () => {
    const user = userEvent.setup()
    render(<><Settings /><PreferenceConsumer /></>)
    expect(screen.queryByRole('combobox', { name: 'My city' })).toBeNull()
    await user.click(screen.getByLabelText('Settings'))
    const city = screen.getByRole('combobox', { name: 'My city' })
    await user.selectOptions(city, 'Kaunas')
    expect(screen.getByLabelText('Shared city').textContent).toBe('Kaunas')
    expect(JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? '{}').city).toBe('Kaunas')
    await user.selectOptions(city, '')
    expect(screen.getByLabelText('Shared city').textContent).toBe('Delivery only')
    expect(JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? '{}').city).toBeNull()
  })

  it('closes on Escape with focus restored, or when clicking outside', async () => {
    const user = userEvent.setup()
    render(<><Settings /><button type="button">Outside</button></>)
    const trigger = screen.getByLabelText('Settings')
    await user.click(trigger)
    await user.tab()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('combobox', { name: 'My city' })).toBeNull()
    expect(document.activeElement).toBe(trigger)
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Outside' }))
    expect(screen.queryByRole('combobox', { name: 'My city' })).toBeNull()
  })
})

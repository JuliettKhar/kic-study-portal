import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getMeetingUrl } from '../../server/utils/schedule-mapper.ts'
import { getMeetingService, toSafeLink } from '../../shared/utils/links.ts'

test('only Meet and Zoom over https are meeting links', () => {
  assert.equal(getMeetingService('https://meet.google.com/abc-defg-hij'), 'Google Meet')
  assert.equal(getMeetingService('https://zoom.us/j/1'), 'Zoom')
  assert.equal(getMeetingService('https://us02web.zoom.us/j/1?pwd=x'), 'Zoom')

  for (const url of [
    'http://zoom.us/j/1',
    'https://evilzoom.us/j/1',
    'https://zoom.us.evil.com/j/1',
    'https://meet.google.com@evil.com/',
    'javascript:alert(1)',
    'zoom.us/j/1',
  ]) {
    assert.equal(getMeetingService(url), null, url)
  }
})

test('links that are not https are not rendered', () => {
  assert.equal(toSafeLink('javascript:alert(1)'), null)
  assert.equal(toSafeLink(undefined), null)
  assert.equal(toSafeLink('https://calendar.google.com/x'), 'https://calendar.google.com/x')
})

test('the meeting link is taken from the event fields in order', () => {
  const meet = 'https://meet.google.com/abc-defg-hij'
  const zoom = 'https://us02web.zoom.us/j/1?pwd=a&from=b'

  assert.equal(getMeetingUrl({ hangoutLink: meet, description: zoom }), meet)
  assert.equal(
    getMeetingUrl({
      conferenceData: {
        entryPoints: [
          { entryPointType: 'phone', uri: 'tel:+81' },
          { entryPointType: 'video', uri: zoom },
        ],
      },
    }),
    zoom,
  )
  assert.equal(getMeetingUrl({ location: `Class Room A, ${meet}` }), meet)
})

test('a meeting wins over help pages and recordings of the same service', () => {
  const help = 'https://support.zoom.us/hc/ja'
  const recording = 'https://us02web.zoom.us/rec/share/x'

  for (const meeting of ['https://us02web.zoom.us/j/10', 'https://meet.google.com/aaa-bbbb-ccc']) {
    const description = `${help} ${recording} ${meeting}`
    assert.equal(getMeetingUrl({ description }), meeting)
  }
  assert.equal(getMeetingUrl({ description: help }), help)
})

test('a link is found in HTML text, after links to other sites', () => {
  const description =
    'Moodle: https://moodle.example.com/1<br><a href="https://zoom.us/j/1?a=1&amp;b=2">Zoom</a>'
  assert.equal(getMeetingUrl({ description }), 'https://zoom.us/j/1?a=1&b=2')
  assert.equal(getMeetingUrl({ description: '(https://zoom.us/j/9).' }), 'https://zoom.us/j/9')
  for (const description of ['https://zoom.us/j/9（パスコード123）', 'https://zoom.us/j/9です']) {
    assert.equal(getMeetingUrl({ description }), 'https://zoom.us/j/9', description)
  }
  assert.equal(
    getMeetingUrl({ hangoutLink: 'https://evil.com', description: 'no link' }),
    undefined,
  )
  assert.equal(getMeetingUrl(null), undefined)
})

// CI runners with coverage are several times slower than a laptop: IndexedDB-backed screens need more than
// Testing Library's default 1 s to settle. Only waits get longer; passing tests stay as fast.
import { configure } from '@testing-library/react'

configure({ asyncUtilTimeout: 5000 })

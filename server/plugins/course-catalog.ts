import { getCourseCatalog } from '../utils/course-catalog'

/** Stops the server at startup when the catalog file is invalid, instead of failing a request. */
export default defineNitroPlugin(() => {
  getCourseCatalog()
})

import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './style.css'
import { Root } from './Root'

createRoot(document.getElementById('root')!).render(<Root />)

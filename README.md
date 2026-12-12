# GovGrid

Reusable, prop-driven ERP data grid for React and TypeScript. The demo app is in `src/App.tsx`, with one component per menu item in `src/pages` and sample data in `src/data` (kept in the browser's localStorage); the grid package entry point is `src/index.ts`.

## Use in another project

Build the package, then install this folder or its generated npm tarball in the consuming React project:

```sh
npm run build
npm install ../make-global-grid
```

Import the component and its isolated stylesheet:

```tsx
import { ErpDataGrid, type GridColumn, type GridFilter } from 'erp-grid-kit';
import 'erp-grid-kit/grid.css';

type Employee = { id: number; name: string; department: string };

const columns: GridColumn<Employee>[] = [
  { key: 'name', label: '이름', width: 180 },
  { key: 'department', label: '부서', width: 140 },
];

const filters: GridFilter<Employee>[] = [
  { name: 'name', label: '이름', placeholder: '이름 검색' },
];

<ErpDataGrid
  title="직원 목록"
  rows={employees}
  columns={columns}
  filters={filters}
  rowKey="id"
  onSearch={(criteria) => console.log(criteria)}
  onRowClick={(employee) => setSelectedEmployee(employee)}
/>
```

### Lookup popup in the search panel

```tsx
const departments: LookupSource = {
  title: '부서 찾기',
  columns: [{ key: 'code', label: '코드', width: 120 }, { key: 'name', label: '명칭' }],
  rows: [{ code: 'D100', name: '경영기획본부' }],
  valueKey: 'name', // value written into the search field
};
const filters = [{ name: 'department', label: '부서', type: 'lookup', lookup: departments }];
```

### Editing, adding and deleting rows

- Column `edit: { type: 'text' | 'number' | 'date' }` or `{ type: 'select', options }` turns cells into inputs; changes arrive in `onEdit(row, changes)`.
- `isEditable(row)` locks rows, `checkable` adds checkboxes.
- `actions[].onClick(targets)` receives the checked rows, or the selected row when nothing is checked.
- For a new row, add it to `rows`, return `true` for it from `isNew(row)` and set `selectedKey`. It stays on top regardless of search and sort.
- `exportName` adds an Excel (CSV) download button. Filters accept `defaultValue`, and filters sharing the same `group` name are shown together on a labelled row.

### Grid layout options

- `headerTone="blue"` (default) / `"light"`: header colour. `rowIndicator` adds the selected-row marker cell.
- `height` + `resizable`: fixed-height scrolling with a pinned header and total row, and a drag handle.
- `pageSize`: turns on paging. Without it, all rows are shown.
- Column `span: 2`: one header over a code + name pair. `required` adds `*`, `lookup` adds a magnifier cell that opens a popup (`onLookup` receives the picked row), `summary` fills the total row. `width` is a number in px.

Column renderers, select and date-range filters, toolbar actions, custom footers, paging, sorting, and row selection are configured through props. Toolbar actions are callbacks, so the consuming application can connect its own REST API or state layer without coupling the grid to a backend.

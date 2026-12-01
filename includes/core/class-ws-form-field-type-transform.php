<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Field_Type_Transform {

		public static function change($field_id, $form_id, $type_to) {

			WS_Form_Common::user_must('edit_form');

			$field_id = absint($field_id);
			$form_id = absint($form_id);
			$type_to = sanitize_key($type_to);

			if($field_id === 0 || $form_id === 0) {

				throw new Exception(esc_html__('Invalid field ID.', 'ws-form'));
			}

			if(WS_Form_Form::db_form_id_from_field($field_id) !== $form_id) {

				throw new Exception(esc_html__('Invalid field ID.', 'ws-form'));
			}

			$field = new WS_Form_Field();
			$field->id = $field_id;
			$field->form_id = $form_id;
			$field->db_guard_form_unlocked();

			if($field->db_read() === false) {

				throw new Exception(esc_html__('Invalid field type.', 'ws-form'));
			}

			$type_from = sanitize_key($field->type);

			if($type_from === $type_to) { return; }

			$transforms = WS_Form_Config::get_field_type_transform();

			if(!isset($transforms[$type_from][$type_to]) || !is_array($transforms[$type_from][$type_to])) {

				throw new Exception(esc_html__('This field type cannot be changed to the selected type.', 'ws-form'));
			}

			$type_to_config = self::type_config($type_to);

			if($type_to_config === false || !empty($type_to_config['pro_required'])) {

				throw new Exception(esc_html__('This field type cannot be changed to the selected type.', 'ws-form'));
			}

			$type_from_config = self::type_config($type_from);

			if($type_from_config === false) {

				throw new Exception(esc_html__('Invalid field type.', 'ws-form'));
			}

			$meta = self::meta_to_array($field->meta);

			// Copy and rewrite before prune, or the source keys are already gone
			$allowed = array('pattern', 'conditional', 'data_grid', 'price_column', 'single_default', 'variables');

			foreach($transforms[$type_from][$type_to] as $method) {

				if(!in_array($method, $allowed, true)) { continue; }

				$function = 'transform_' . $method;

				self::$function($meta, $type_from, $type_to, $field_id, $form_id);
			}

			self::prune_meta($meta, $type_from_config, $type_to_config, $field_id);
			self::fill_meta($meta, $type_to_config);

			// Types such as hidden are always full width
			if(!empty($type_to_config['mask_wrappers_drop'])) {

				self::reset_breakpoints($meta, $field_id);
			}

			self::update_type($field, $type_to, $type_from_config, $type_to_config);
			self::save_meta($field_id, $meta);
		}

		private static function transform_pattern(&$meta, $type_from, $type_to, $field_id, $form_id) {

			$from_key = self::pattern_key($type_from);
			$to_key = self::pattern_key($type_to);

			if($from_key === false || $to_key === false || $from_key === $to_key) { return; }

			if(!array_key_exists($from_key, $meta)) { return; }

			$meta[$to_key] = $meta[$from_key];
			unset($meta[$from_key]);
		}

		private static function transform_data_grid(&$meta, $type_from, $type_to, $field_id, $form_id) {

			$from = self::choice_meta($type_from);
			$to = self::choice_meta($type_to);

			if($from === false || $to === false) { return; }

			if(array_key_exists($from['grid'], $meta)) {

				$meta[$to['grid']] = json_decode(wp_json_encode($meta[$from['grid']]));

				if($from['grid'] !== $to['grid']) { unset($meta[$from['grid']]); }
			}

			foreach(array('label', 'value', 'parse_variable', 'price') as $role) {

				if(!isset($from[$role]) || !isset($to[$role]) || $from[$role] === $to[$role]) { continue; }

				if(!array_key_exists($from[$role], $meta)) { continue; }

				$meta[$to[$role]] = $meta[$from[$role]];
				unset($meta[$from[$role]]);
			}

			$from_prefix = $from['cascade'];
			$to_prefix = $to['cascade'];
			$prefix_length = strlen($from_prefix);

			foreach(array_keys($meta) as $key) {

				if($key !== $from_prefix && strpos($key, $from_prefix . '_') !== 0) { continue; }

				$new_key = $to_prefix . substr($key, $prefix_length);

				if($new_key === $key || array_key_exists($new_key, $meta)) { continue; }

				$meta[$new_key] = $meta[$key];
				unset($meta[$key]);
			}
		}

		private static function transform_price_column(&$meta, $type_from, $type_to, $field_id, $form_id) {

			$from = self::choice_meta($type_from);
			$to = self::choice_meta($type_to);

			if($from === false || $to === false) { return; }

			$from_price = isset($from['price']);
			$to_price = isset($to['price']);

			if($from_price === $to_price || !isset($meta[$to['grid']]) || !is_object($meta[$to['grid']])) { return; }

			if($to_price) {

				self::grid_add_price_column($meta[$to['grid']], $meta, $to['price']);

			} else {

				self::grid_remove_price_column($meta[$to['grid']], $meta, $from['price']);
			}
		}

		private static function transform_single_default(&$meta, $type_from, $type_to, $field_id, $form_id) {

			if($type_to !== 'radio' && $type_to !== 'price_radio') { return; }

			$choice = self::choice_meta($type_to);

			if($choice !== false && isset($meta[$choice['grid']]) && is_object($meta[$choice['grid']])) {

				$kept = false;
				$grid = $meta[$choice['grid']];

				if(isset($grid->groups) && is_array($grid->groups)) {

					foreach($grid->groups as $group) {

						if(!is_object($group) || !isset($group->rows) || !is_array($group->rows)) { continue; }

						foreach($group->rows as $row) {

							if(!is_object($row) || !self::row_is_default($row)) { continue; }

							if($kept) {

								unset($row->default);

							} else {

								$kept = true;
							}
						}
					}
				}
			}

			if(!array_key_exists('default_value', $meta)) { return; }

			if(is_array($meta['default_value'])) {

				$meta['default_value'] = (string) reset($meta['default_value']);

			} elseif(is_string($meta['default_value']) && strpos($meta['default_value'], ',') !== false) {

				$parts = explode(',', $meta['default_value']);
				$meta['default_value'] = $parts[0];
			}
		}

		private static function transform_conditional(&$meta, $type_from, $type_to, $field_id, $form_id) {

			$ws_form_meta = new WS_Form_Meta();
			$ws_form_meta->object = 'form';
			$ws_form_meta->parent_id = $form_id;
			$form_meta = $ws_form_meta->db_read_all();

			if(!isset($form_meta->conditional) || !is_object($form_meta->conditional)) { return; }

			$conditional = $form_meta->conditional;

			if(!isset($conditional->groups[0]->rows) || !is_array($conditional->groups[0]->rows)) { return; }

			$changed = false;
			$rows = array();

			foreach($conditional->groups[0]->rows as $row) {

				if(!is_object($row)) {

					$rows[] = $row;
					continue;
				}

				$raw = self::row_logic_raw($row);

				if($raw === null) {

					$rows[] = $row;
					continue;
				}

				$logic = is_object($raw) ? $raw : json_decode($raw);

				if(!is_object($logic)) {

					$rows[] = $row;
					continue;
				}

				$row_changed = self::conditional_logic($logic, $field_id, $type_from, $type_to);

				if(isset($logic->if) && is_array($logic->if) && count($logic->if) === 0) {

					$changed = true;
					continue;
				}

				if($row_changed) {

					$changed = true;

					if(is_string($raw)) { self::row_logic_set($row, wp_json_encode($logic)); }
				}

				$rows[] = $row;
			}

			if(!$changed) { return; }

			$conditional->groups[0]->rows = array_values($rows);

			$ws_form_meta->db_update_from_array(array('conditional' => $conditional));
		}

		private static function transform_variables(&$meta, $type_from, $type_to, $field_id, $form_id) {

			$replacer = self::variable_replacer($type_from, $type_to, $field_id);

			if($replacer === false) { return; }

			self::rewrite_meta_tree($meta, $replacer);

			self::rewrite_stored_meta('form', array($form_id), $replacer);
			self::rewrite_stored_meta('group', self::form_object_ids($form_id, 'group'), $replacer);
			self::rewrite_stored_meta('section', self::form_object_ids($form_id, 'section'), $replacer);

			$field_ids = array();

			foreach(self::form_object_ids($form_id, 'field') as $id) {

				if(absint($id) !== absint($field_id)) { $field_ids[] = $id; }
			}

			self::rewrite_stored_meta('field', $field_ids, $replacer);
		}

		private static function conditional_logic($logic, $field_id, $type_from, $type_to) {

			$changed = false;

			if(isset($logic->if) && is_array($logic->if)) {

				$groups = array();

				foreach($logic->if as $group) {

					if(!is_object($group) || !isset($group->conditions) || !is_array($group->conditions)) {

						$groups[] = $group;
						continue;
					}

					$conditions = $group->conditions;

					if(self::conditional_nodes($conditions, $field_id, $type_from, $type_to, 'logic')) {

						$changed = true;
					}

					$group->conditions = $conditions;

					if(count($group->conditions) === 0) {

						$changed = true;
						continue;
					}

					$groups[] = $group;
				}

				if(count($groups) !== count($logic->if)) { $changed = true; }

				$logic->if = array_values($groups);
			}

			foreach(array('then', 'else') as $branch) {

				if(!isset($logic->{$branch}) || !is_array($logic->{$branch})) { continue; }

				$nodes = $logic->{$branch};

				if(self::conditional_nodes($nodes, $field_id, $type_from, $type_to, 'action')) {

					$changed = true;
				}

				$logic->{$branch} = $nodes;
			}

			return $changed;
		}

		private static function conditional_nodes(&$nodes, $field_id, $type_from, $type_to, $key) {

			$changed = false;
			$kept = array();
			$enabled_key = ($key === 'logic') ? 'logics_enabled' : 'actions_enabled';
			$enabled = self::enabled_ids($type_to, $enabled_key);
			$single_row = ($type_to === 'radio' || $type_to === 'price_radio');

			foreach($nodes as $node) {

				if(!is_object($node) || !isset($node->object) || $node->object !== 'field' || absint(isset($node->object_id) ? $node->object_id : 0) !== absint($field_id)) {

					$kept[] = $node;
					continue;
				}

				if(!isset($node->{$key}) || $node->{$key} === '') {

					$kept[] = $node;
					continue;
				}

				$new_id = self::conditional_id($key, $type_from, $type_to, $node->{$key});

				if($new_id === false || (is_array($enabled) && !in_array($new_id, $enabled, true))) {

					$changed = true;
					continue;
				}

				if($new_id !== $node->{$key}) {

					$node->{$key} = $new_id;
					$changed = true;
				}

				if($single_row && self::keep_first_row_id($node)) { $changed = true; }

				$kept[] = $node;
			}

			if(count($kept) !== count($nodes)) { $changed = true; }

			$nodes = array_values($kept);

			return $changed;
		}

		private static function conditional_id($kind, $type_from, $type_to, $id) {

			$lookup = self::conditional_lookup($kind);
			$by_source = $lookup['source'];
			$by_target = $lookup['target'];
			$fallback = $lookup['fallback'];

			if(!isset($by_source[$type_from][$id])) { return $id; }

			$canonical = $by_source[$type_from][$id];

			if(isset($by_target[$canonical][$type_to])) { return $by_target[$canonical][$type_to]; }

			if(isset($fallback[$canonical]) && isset($by_target[$fallback[$canonical]][$type_to])) {

				return $by_target[$fallback[$canonical]][$type_to];
			}

			return false;
		}

		private static function conditional_lookup($kind) {

			static $lookups = array();

			if(isset($lookups[$kind])) { return $lookups[$kind]; }

			$by_source = array();
			$by_target = array();
			$fallback = array();
			$text = array('text', 'textarea', 'tel', 'email', 'url', 'search', 'hidden');
			$selects = array('select', 'price_select');
			$checks = array('checkbox', 'price_checkbox', 'radio', 'price_radio');
			$check_counts = array('checkbox', 'price_checkbox');

			if($kind === 'logic') {

				foreach(array('contains', 'contains_not', 'starts', 'starts_not', 'ends', 'ends_not', 'cc==', 'cc!=', 'cc>', 'cc<', 'regex', 'regex_not') as $id) {

					self::map_types($by_source, $by_target, $id, $text, $id);
				}

				foreach(array('blank', 'blank_not', 'field_match', 'field_match_not', 'validate', 'validate_not', 'click', 'mousedown', 'mouseup', 'mouseover', 'mouseout', 'touchstart', 'touchend', 'touchmove', 'touchcancel', 'focus', 'blur', 'change', 'input', 'change_input', 'keyup', 'keydown') as $id) {

					self::map_types($by_source, $by_target, $id, $text, $id);
					self::map_types($by_source, $by_target, $id, array('number', 'range', 'rating', 'price', 'datetime', 'color'), $id);
				}

				$numeric = array('number', 'range', 'rating', 'price');

				self::map_types($by_source, $by_target, 'equals', $text, 'equals');
				self::map_types($by_source, $by_target, 'equals', $numeric, '==');
				self::map_add($by_source, $by_target, 'equals', 'datetime', 'd==');
				self::map_add($by_source, $by_target, 'equals', 'color', 'c==');
				self::map_types($by_source, $by_target, 'equals_not', $text, 'equals_not');
				self::map_types($by_source, $by_target, 'equals_not', $numeric, '!=');
				self::map_add($by_source, $by_target, 'equals_not', 'datetime', 'd!=');
				self::map_add($by_source, $by_target, 'equals_not', 'color', 'c!=');
				self::map_types($by_source, $by_target, 'lt', $numeric, '<');
				self::map_add($by_source, $by_target, 'lt', 'datetime', 'd<');
				self::map_add($by_source, $by_target, 'lt', 'hidden', '<');
				self::map_types($by_source, $by_target, 'gt', $numeric, '>');
				self::map_add($by_source, $by_target, 'gt', 'datetime', 'd>');
				self::map_add($by_source, $by_target, 'gt', 'hidden', '>');
				self::map_types($by_source, $by_target, 'lte', $numeric, '<=');
				self::map_add($by_source, $by_target, 'lte', 'datetime', 'd<=');
				self::map_add($by_source, $by_target, 'lte', 'hidden', '<=');
				self::map_types($by_source, $by_target, 'gte', $numeric, '>=');
				self::map_add($by_source, $by_target, 'gte', 'datetime', 'd>=');
				self::map_add($by_source, $by_target, 'gte', 'hidden', '>=');
				self::map_add($by_source, $by_target, 'regex_email', 'email', 'regex_email');
				self::map_add($by_source, $by_target, 'regex_email_not', 'email', 'regex_email_not');
				self::map_add($by_source, $by_target, 'regex_url', 'url', 'regex_url');
				self::map_add($by_source, $by_target, 'regex_url_not', 'url', 'regex_url_not');

				$fallback = array(

					'regex_email'		=>	'regex',
					'regex_email_not'	=>	'regex_not',
					'regex_url'			=>	'regex',
					'regex_url_not'		=>	'regex_not'
				);

				foreach(array(

					'selected'					=>	'checked',
					'selected_not'				=>	'checked_not',
					'selected_any'				=>	'checked_any',
					'selected_any_not'			=>	'checked_any_not',
					'selected_value_equals'		=>	'checked_value_equals'

				) as $select_id => $check_id) {

					self::map_types($by_source, $by_target, $select_id, $selects, $select_id);
					self::map_types($by_source, $by_target, $select_id, $checks, $check_id);
				}

				foreach(array(

					'selected_all'		=>	'checked_all',
					'selected_all_not'	=>	'checked_all_not',
					'rs=='				=>	'rc==',
					'rs!='				=>	'rc!=',
					'rs>'				=>	'rc>',
					'rs<'				=>	'rc<'

				) as $select_id => $check_id) {

					self::map_types($by_source, $by_target, $select_id, $selects, $select_id);
					self::map_types($by_source, $by_target, $select_id, $check_counts, $check_id);
				}

			} else {

				foreach(array(

					'text'		=>	'value',
					'search'	=>	'value',
					'textarea'	=>	'value_textarea',
					'number'	=>	'value_number',
					'tel'		=>	'value_tel',
					'email'		=>	'value_email',
					'url'		=>	'value_url',
					'datetime'	=>	'value_datetime',
					'range'		=>	'value_range',
					'rating'	=>	'value_rating',
					'price'		=>	'value_number',
					'color'		=>	'value_color',
					'hidden'	=>	'value'

				) as $type => $id) {

					self::map_add($by_source, $by_target, 'value', $type, $id);
				}

				foreach(array(

					'value_row_select'			=>	'value_row_check',
					'value_row_deselect'		=>	'value_row_uncheck',
					'value_row_select_value'	=>	'value_row_check_value',
					'value_row_deselect_value'	=>	'value_row_uncheck_value'

				) as $select_id => $check_id) {

					self::map_types($by_source, $by_target, $select_id, $selects, $select_id);
					self::map_types($by_source, $by_target, $select_id, $checks, $check_id);
				}

				foreach(array(

					'value_row_select_all'		=>	'value_row_check_all',
					'value_row_deselect_all'	=>	'value_row_uncheck_all',
					'select_min'				=>	'checkbox_min',
					'select_max'				=>	'checkbox_max'

				) as $select_id => $check_id) {

					self::map_types($by_source, $by_target, $select_id, $selects, $select_id);
					self::map_types($by_source, $by_target, $select_id, $check_counts, $check_id);
				}
			}

			$lookups[$kind] = array(

				'source'	=>	$by_source,
				'target'	=>	$by_target,
				'fallback'	=>	$fallback
			);

			return $lookups[$kind];
		}

		private static function map_add(&$by_source, &$by_target, $canonical, $type, $id) {

			$by_target[$canonical][$type] = $id;

			if(!isset($by_source[$type][$id])) { $by_source[$type][$id] = $canonical; }
		}

		private static function map_types(&$by_source, &$by_target, $canonical, $types, $id) {

			foreach($types as $type) {

				self::map_add($by_source, $by_target, $canonical, $type, $id);
			}
		}

		private static function keep_first_row_id($node) {

			if(!isset($node->object_row_id)) { return false; }

			if(is_array($node->object_row_id)) {

				if(count($node->object_row_id) < 2) { return false; }

				$node->object_row_id = array(reset($node->object_row_id));

				return true;
			}

			if(is_string($node->object_row_id) && strpos($node->object_row_id, ',') !== false) {

				$parts = explode(',', $node->object_row_id);
				$node->object_row_id = $parts[0];

				return true;
			}

			return false;
		}

		private static function variable_replacer($type_from, $type_to, $field_id) {

			$from = self::variable_family($type_from);
			$to = self::variable_family($type_to);
			$field_id = absint($field_id);

			if(count($from) === 0 || $field_id === 0) { return false; }

			return function($value) use ($from, $to, $field_id) {

				foreach($from as $role => $name) {

					$pattern = '/#' . preg_quote($name, '/') . '\(\s*' . $field_id;

					if(isset($to[$role]) && $to[$role] !== $name) {

						$value = preg_replace($pattern . '(?=\s*[,)])/', '#' . $to[$role] . '(' . $field_id, $value);

					} elseif(!isset($to[$role])) {

						$value = preg_replace($pattern . '\s*(?:,[^)]*)?\)/', '', $value);
					}
				}

				return is_string($value) ? $value : '';
			};
		}

		private static function variable_family($type) {

			switch($type) {

				case 'select' :
				case 'price_select' :

					return array(

						'count'			=>	'select_count',
						'count_total'	=>	'select_count_total',
						'label'			=>	'select_option_text'
					);

				case 'checkbox' :
				case 'price_checkbox' :

					return array(

						'count'			=>	'checkbox_count',
						'count_total'	=>	'checkbox_count_total',
						'label'			=>	'checkbox_label'
					);

				case 'radio' :
				case 'price_radio' :

					return array(

						'label'			=>	'radio_label'
					);

				default :

					return array();
			}
		}

		private static function rewrite_stored_meta($object, $parent_ids, $replacer) {

			if(!is_array($parent_ids)) { return; }

			foreach($parent_ids as $parent_id) {

				$parent_id = absint($parent_id);

				if($parent_id === 0) { continue; }

				$ws_form_meta = new WS_Form_Meta();
				$ws_form_meta->object = $object;
				$ws_form_meta->parent_id = $parent_id;
				$meta_object = $ws_form_meta->db_read_all();
				$changed = array();

				foreach($meta_object as $key => $value) {

					if(self::rewrite_meta_tree($value, $replacer)) { $changed[$key] = $value; }
				}

				if(count($changed) === 0) { continue; }

				$ws_form_meta->db_update_from_array($changed);
			}
		}

		private static function rewrite_meta_tree(&$value, $replacer) {

			if(is_string($value)) {

				$new_value = $replacer($value);

				if(!is_string($new_value) || $new_value === $value) { return false; }

				$value = $new_value;

				return true;
			}

			$changed = false;

			if(is_array($value)) {

				foreach($value as &$child) {

					if(self::rewrite_meta_tree($child, $replacer)) { $changed = true; }
				}

				unset($child);

				return $changed;
			}

			if(is_object($value)) {

				foreach($value as $key => $child) {

					if(!self::rewrite_meta_tree($child, $replacer)) { continue; }

					$value->{$key} = $child;
					$changed = true;
				}
			}

			return $changed;
		}

		private static function grid_add_price_column($grid, &$meta, $price_key) {

			if(!isset($grid->columns) || !is_array($grid->columns)) { $grid->columns = array(); }

			$max = 0;

			foreach($grid->columns as $column) {

				$id = is_object($column) ? absint($column->id) : (isset($column['id']) ? absint($column['id']) : 0);

				if($id > $max) { $max = $id; }
			}

			$new_id = $max + 1;

			$grid->columns[] = (object) array(

				'id'	=>	$new_id,
				'label'	=>	__('Price', 'ws-form')
			);

			if(isset($grid->groups) && is_array($grid->groups)) {

				foreach($grid->groups as $group) {

					if(!is_object($group) || !isset($group->rows) || !is_array($group->rows)) { continue; }

					foreach($group->rows as $row) {

						if(!is_object($row)) { continue; }

						if(!isset($row->data) || !is_array($row->data)) { $row->data = array(); }

						$row->data[] = '';
					}
				}
			}

			$meta[$price_key] = $new_id;
		}

		private static function grid_remove_price_column($grid, &$meta, $price_key) {

			$index = null;

			if(isset($meta[$price_key]) && isset($grid->columns) && is_array($grid->columns)) {

				$price_id = absint($meta[$price_key]);

				foreach($grid->columns as $column_index => $column) {

					$id = is_object($column) ? absint($column->id) : (isset($column['id']) ? absint($column['id']) : -1);

					if($id !== $price_id) { continue; }

					$index = $column_index;
					break;
				}
			}

			if($index !== null) {

				array_splice($grid->columns, $index, 1);

				if(isset($grid->groups) && is_array($grid->groups)) {

					foreach($grid->groups as $group) {

						if(!is_object($group) || !isset($group->rows) || !is_array($group->rows)) { continue; }

						foreach($group->rows as $row) {

							if(!is_object($row) || !isset($row->data) || !is_array($row->data) || !array_key_exists($index, $row->data)) { continue; }

							array_splice($row->data, $index, 1);
						}
					}
				}
			}

			unset($meta[$price_key]);
		}

		private static function prune_meta(&$meta, $type_from_config, $type_to_config, $field_id) {

			$catalog = WS_Form_Config::get_meta_keys(0, false);
			$from_keys = WS_Form_Common::get_field_type_config_meta_keys($type_from_config, $catalog);
			$to_keys = WS_Form_Common::get_field_type_config_meta_keys($type_to_config, $catalog);

			foreach($from_keys as $key => $unused) {

				if(isset($to_keys[$key])) { continue; }

				unset($meta[$key]);
				self::meta_delete($field_id, $key);
			}
		}

		private static function fill_meta(&$meta, $type_to_config) {

			if(!isset($type_to_config['fieldsets'])) { return; }

			$field = new WS_Form_Field();
			$defaults = $field->build_meta_data(array('fieldsets' => $type_to_config['fieldsets']), WS_Form_Config::get_meta_keys(0, false));

			foreach($defaults as $key => $value) {

				if(!array_key_exists($key, $meta)) { $meta[$key] = $value; }
			}
		}

		private static function reset_breakpoints(&$meta, $field_id) {

			foreach(array_keys($meta) as $key) {

				if(strpos($key, 'breakpoint_size_') !== 0 && strpos($key, 'breakpoint_offset_') !== 0) { continue; }

				unset($meta[$key]);
				self::meta_delete($field_id, $key);
			}
		}

		private static function update_type($field, $type_to, $type_from_config, $type_to_config) {

			global $wpdb;

			$data = array(

				'type'			=>	$type_to,
				'date_updated'	=>	WS_Form_Common::get_mysql_date()
			);
			$format = array('%s', '%s');

			// Keep a default label in step with the new type
			$label = self::label_if_default($field, $type_from_config, $type_to_config);

			if($label !== false) {

				$data['label'] = $label;
				$format[] = '%s';
			}

			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
			$result = $wpdb->update(

				$field->table_name,
				$data,
				array('id' => $field->id),
				$format,
				array('%d')
			);

			if($result === false) {

				/* translators: %s: Error message */
				throw new Exception(esc_html(sprintf(__('Error updating field: %s', 'ws-form'), $wpdb->last_error)));
			}
		}

		private static function save_meta($field_id, $meta) {

			$ws_form_meta = new WS_Form_Meta();
			$ws_form_meta->object = 'field';
			$ws_form_meta->parent_id = $field_id;
			$ws_form_meta->db_update_from_array($meta);
		}

		private static function meta_delete($field_id, $key) {

			global $wpdb;

			$ws_form_meta = new WS_Form_Meta();
			$ws_form_meta->object = 'field';

			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom database table
			$wpdb->delete(

				$ws_form_meta->db_get_table_name(),
				array(

					'parent_id'	=>	absint($field_id),
					// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Custom field meta table
					'meta_key'	=>	$key
				),
				array('%d', '%s')
			);
		}

		private static function form_object_ids($form_id, $object) {

			global $wpdb;

			switch($object) {

				case 'group' :

					$sql = "SELECT id FROM {$wpdb->prefix}wsf_group WHERE form_id = %d";
					break;

				case 'section' :

					$sql = "SELECT s.id FROM {$wpdb->prefix}wsf_section s INNER JOIN {$wpdb->prefix}wsf_group g ON g.id = s.group_id WHERE g.form_id = %d";
					break;

				default :

					$sql = "SELECT f.id FROM {$wpdb->prefix}wsf_field f INNER JOIN {$wpdb->prefix}wsf_section s ON s.id = f.section_id INNER JOIN {$wpdb->prefix}wsf_group g ON g.id = s.group_id WHERE g.form_id = %d";
			}

			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.NotPrepared,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Custom database table, table names are interpolated, values are prepared
			return $wpdb->get_col($wpdb->prepare($sql, absint($form_id)));
		}

		private static function label_if_default($field, $type_from_config, $type_to_config) {

			$current = trim((string) $field->label);
			$from = trim((string) self::default_label($type_from_config));

			if($current !== $from) { return false; }

			$label = self::default_label($type_to_config);

			if(strlen($label) > WS_FORM_LABEL_MAX_LENGTH) {

				$label = substr($label, 0, WS_FORM_LABEL_MAX_LENGTH);
			}

			$label = WS_Form_Common::santitize_unfiltered_input($label);

			if($label === $current) { return false; }

			return $label;
		}

		private static function default_label($config) {

			if(isset($config['label_default']) && $config['label_default'] !== '') {

				return $config['label_default'];
			}

			return __('Field', 'ws-form');
		}

		private static function type_config($type) {

			$groups = WS_Form_Config::get_field_types(false);

			foreach($groups as $group) {

				if(isset($group['types'][$type])) { return $group['types'][$type]; }
			}

			return false;
		}

		private static function pattern_key($type) {

			switch($type) {

				case 'tel' : return 'pattern_tel';
				case 'email' : return 'pattern_email';
				case 'text' :
				case 'url' :
				case 'search' : return 'pattern';
			}

			return false;
		}

		private static function choice_meta($type) {

			$table = array(

				'select' => array(

					'grid'				=>	'data_grid_select',
					'label'				=>	'select_field_label',
					'value'				=>	'select_field_value',
					'parse_variable'	=>	'select_field_parse_variable',
					'cascade'			=>	'select_cascade'
				),

				'checkbox' => array(

					'grid'				=>	'data_grid_checkbox',
					'label'				=>	'checkbox_field_label',
					'value'				=>	'checkbox_field_value',
					'parse_variable'	=>	'checkbox_field_parse_variable',
					'cascade'			=>	'checkbox_cascade'
				),

				'radio' => array(

					'grid'				=>	'data_grid_radio',
					'label'				=>	'radio_field_label',
					'value'				=>	'radio_field_value',
					'parse_variable'	=>	'radio_field_parse_variable',
					'cascade'			=>	'radio_cascade'
				),

				'price_select' => array(

					'grid'				=>	'data_grid_select_price',
					'label'				=>	'select_price_field_label',
					'value'				=>	'select_price_field_value',
					'price'				=>	'select_price_field_price',
					'parse_variable'	=>	'select_price_field_parse_variable',
					'cascade'			=>	'price_select_cascade'
				),

				'price_checkbox' => array(

					'grid'				=>	'data_grid_checkbox_price',
					'label'				=>	'checkbox_price_field_label',
					'value'				=>	'checkbox_price_field_value',
					'price'				=>	'checkbox_price_field_price',
					'parse_variable'	=>	'checkbox_price_field_parse_variable',
					'cascade'			=>	'price_checkbox_cascade'
				),

				'price_radio' => array(

					'grid'				=>	'data_grid_radio_price',
					'label'				=>	'radio_price_field_label',
					'value'				=>	'radio_price_field_value',
					'price'				=>	'radio_price_field_price',
					'parse_variable'	=>	'radio_price_field_parse_variable',
					'cascade'			=>	'price_radio_cascade'
				)
			);

			return isset($table[$type]) ? $table[$type] : false;
		}

		private static function enabled_ids($type, $key) {

			$config = self::type_config($type);

			if(!is_array($config) || !isset($config['conditional'][$key]) || !is_array($config['conditional'][$key])) { return null; }

			return $config['conditional'][$key];
		}

		private static function meta_to_array($meta_object) {

			$meta = array();

			if(!is_object($meta_object)) { return $meta; }

			foreach($meta_object as $key => $value) { $meta[$key] = $value; }

			return $meta;
		}

		private static function row_is_default($row) {

			if(!isset($row->default)) { return false; }

			return $row->default !== '' && $row->default !== '0' && $row->default !== 0 && $row->default !== false;
		}

		private static function row_logic_raw($row) {

			if(!isset($row->data)) { return null; }

			if(is_array($row->data) && array_key_exists(1, $row->data)) { return $row->data[1]; }

			if(is_object($row->data) && isset($row->data->{1})) { return $row->data->{1}; }

			return null;
		}

		private static function row_logic_set($row, $json) {

			if(is_array($row->data)) { $row->data[1] = $json; }

			if(is_object($row->data)) { $row->data->{1} = $json; }
		}
	}
